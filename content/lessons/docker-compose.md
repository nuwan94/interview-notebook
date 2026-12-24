---
title: Docker Compose — run a multi-container application with one file
nav: Docker Compose
slug: docker-compose
summary: How Docker Compose defines and runs a multi-container application: services, networks, volumes, healthchecks and depends_on, environment and secrets, profiles and override files, watch mode, Spring Boot integration and Testcontainers, and when to move to Kubernetes, with YAML examples and interview questions.
tags: [Docker, Compose, Containers, Local development, Spring Boot, Testcontainers]
order: 43
topic: Containers / Docker
updated: 2026-12-24
subnav: true
---

A real application is never one container. A Spring Boot service needs a database, a cache and maybe Kafka. Starting each one with a long `docker run` command and joining the networks by hand does not scale. **Docker Compose** lets you describe the whole set in one `compose.yaml` file and start it with `docker compose up`.

Interviewers ask questions like these:

- How do services find each other?
- What does `depends_on` really guarantee?
- How do you keep data between restarts?
- How do you handle secrets and settings for each environment?
- When is Compose not enough?

This lesson builds on [Docker](lesson:docker) and leads towards [Kubernetes](lesson:kubernetes). The first surprise for most people is the start order:

```demo
name: started-not-ready
```

> **One sentence to remember:** *Compose turns one YAML file into a private network, named volumes and containers that find each other by service name, which is great for local work and not an orchestrator for production clusters.*

## The Compose file {#file}

```yaml
# compose.yaml  (the old top-level "version:" key is obsolete and can be omitted)
name: bank

services:
  app:
    build: .                                  # build the image from the Dockerfile in this directory
    ports:
      - "8080:8080"                           # host:container, the only way in from outside
    environment:
      SPRING_DATASOURCE_URL: jdbc:postgresql://db:5432/bank
      SPRING_DATASOURCE_USERNAME: bank
      SPRING_DATA_REDIS_HOST: redis
    env_file: [.env]                          # extra variables, not committed
    depends_on:
      db:
        condition: service_healthy            # wait for the healthcheck, not just for the start
      redis:
        condition: service_started
    restart: unless-stopped

  db:
    image: postgres:16
    environment:
      POSTGRES_DB: bank
      POSTGRES_USER: bank
      POSTGRES_PASSWORD_FILE: /run/secrets/db_password
    secrets: [db_password]
    volumes:
      - pgdata:/var/lib/postgresql/data       # named volume: data survives container removal
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U bank -d bank"]
      interval: 5s
      timeout: 3s
      retries: 10

  redis:
    image: redis:7
    command: ["redis-server", "--maxmemory", "256mb", "--maxmemory-policy", "allkeys-lru"]

volumes:
  pgdata:

secrets:
  db_password:
    file: ./secrets/db_password.txt
```

The file has these top-level sections:

- **`services`** holds the containers.
- **`volumes`** holds named storage.
- **`networks`** holds custom networks. Compose creates a default one for you.
- **`secrets`** and **`configs`** hold files that Compose mounts into containers.

The command is **`docker compose`**. This is Compose V2, a plugin of the Docker CLI. The old standalone `docker-compose` (V1) is no longer maintained.

## What `docker compose up` does {#up}

`up` does four things:

1. It reads `compose.yaml` (and `compose.override.yaml` if it exists) and the `.env` file, and fills in the `${VARIABLES}`.
2. It creates a **project**, named by `name:` or by the folder. It also creates a **default network** called `bank_default` and the named **volumes**.
3. It builds the images that have a `build:` section and pulls the others.
4. It creates and starts the containers in **dependency order**. It shows their logs, or returns at once with `-d`.

Every service can reach the others by its **service name**, through Docker's built-in DNS. So the app connects to `db:5432`. Inside a container, `localhost` means that container itself. Only the ports under `ports:` are published to your machine. `expose:` only documents a port for other containers.

```demo
name: find-the-database
```

```bash
docker compose up -d --build        # create and start in the background, rebuilding changed images
docker compose ps                   # status and health
docker compose logs -f app          # follow one service
docker compose exec db psql -U bank # run a command in a running container
docker compose run --rm app ./gradlew test   # one-off container from a service definition
docker compose config               # print the merged, resolved file (great for debugging)
docker compose down                 # stop and remove containers and the network
docker compose down -v              # ...and also the named volumes (deletes data)
```

## Startup order and healthchecks {#healthchecks}

`depends_on` sets the **start order**. By default it waits only until the other container has **started**. It does not wait until the service inside is ready. A database container starts in a second, but it needs several more seconds before it accepts connections. So the app can fail on its first connection.

| Condition | Compose waits until |
| --- | --- |
| `service_started` (default) | The container is running. |
| `service_healthy` | The `healthcheck` of the dependency reports healthy. |
| `service_completed_successfully` | The dependency has exited with code 0, for example a migration job. |

Give a `healthcheck` to every service that others wait for. Also make the app itself tough:

- Retry the database connection.
- Use a migration tool such as Flyway, so start order is not the only safeguard.
- Rely on Spring Boot's retries and connection pool validation to cover short gaps.

## Networking, volumes and data {#storage}

- **Networks.** The default network is enough for one application. Add more networks to keep parts apart. For example, use a `frontend` and a `backend` network, and put the database only on the backend one.
- **Named volumes** (`pgdata:/var/lib/postgresql/data`) are managed by Docker. They survive `docker compose down`, but not `down -v`. Use them for databases.
- **Bind mounts** (`./config:/app/config:ro`) map a host folder into the container. They are good for source code and configuration in development. Permissions and speed differ by platform.
- **tmpfs** mounts keep data in memory only.
- A database in a container is for development. In production, use a managed database service or well-run storage.

## Configuration, environment and secrets {#config}

- `environment:` sets variables inline. `env_file:` loads them from a file.
- Compose also reads a **`.env`** file next to `compose.yaml`. It uses it to fill in `${VAR}` inside the YAML itself, for example `image: bank/app:${TAG:-dev}`.
- **Do not commit secrets.** Keep `.env` in `.gitignore`. For passwords, prefer **secrets**. Compose mounts them as files at `/run/secrets/<name>`, and many images read them through `*_FILE` variables.
- Anything in `environment:` shows up in `docker inspect` and in the process list of the host. That is fine for a development password and wrong for a production credential.

## Profiles, override files and reuse {#profiles}

| Feature | What it is for |
| --- | --- |
| **`compose.override.yaml`** | Compose merges it over `compose.yaml` on its own. Use it for local ports, bind mounts and debug flags. |
| **`-f a.yaml -f b.yaml`** | Layers you pick by hand, for example `compose.yaml` plus `compose.prod.yaml`. |
| **`profiles: [debug]`** | Optional services, such as pgAdmin or Kafka UI, that start only with `--profile debug`. |
| **`extends`** | Reuses one service definition inside another. |
| **`include`** | Pulls another Compose file, such as a shared platform stack, into this one. |
| **YAML anchors and `x-` fields** | Share repeated blocks inside one file. |

```yaml
# compose.override.yaml (automatic in development)
services:
  app:
    ports: ["5005:5005"]                      # remote debugger
    environment:
      JAVA_TOOL_OPTIONS: -agentlib:jdwp=transport=dt_socket,server=y,suspend=n,address=*:5005
    develop:
      watch:
        - action: rebuild                     # rebuild the image when the build files change
          path: ./pom.xml
        - action: sync                        # copy changed files into the running container
          path: ./src/main/resources
          target: /app/resources
  pgadmin:
    image: dpage/pgadmin4
    profiles: [debug]
    ports: ["5050:80"]
```

`docker compose watch` (Compose 2.22 and later) then keeps the container in step with your edits. It uses the actions `sync`, `rebuild` and `sync+restart`.

## Resources, restart and logging {#runtime}

- `restart: unless-stopped` (or `on-failure`) restarts a crashed container and brings it back after a reboot.
- `deploy.resources.limits` (`cpus` and `memory`) limits a container. Set a memory limit, so the [JVM](lesson:docker#jvm) sizes its heap from it.
- `logging:` sets the log driver and log rotation, so local disks do not fill up with logs.
- `stop_grace_period` gives the app time to shut down cleanly (Spring's `server.shutdown=graceful`).
- `init: true` runs a tiny init process. It passes signals on and cleans up zombie processes.

## Compose with Spring Boot {#spring}

- **Spring Boot Docker Compose support** (Spring Boot 3.1 and later). Add `spring-boot-docker-compose` as a development dependency. When you run the app from the IDE, Boot finds `compose.yaml` and runs `docker compose up`. It waits for the services and sets up the `DataSource`, Redis and Kafka connection details by itself. It stops them on exit. You do not copy hosts and ports into `application.yml`.
- **Testcontainers** starts containers from the test code itself. Each test class or suite gets its own set, with random ports and automatic cleanup. Use it for **automated tests**, where you need isolation and repeatable CI runs. Use Compose for the **developer's running environment**. In Spring Boot 3.1 and later, `@ServiceConnection` wires Testcontainers beans just as automatically. See [Spring testing](lesson:spring-testing).
- A common layout has two parts. `compose.yaml` holds only the dependencies (database, Redis, Kafka), and the app runs in the IDE. A second profile also builds and runs the app image, to test the real container.

## Compose in context {#context}

| Aspect | Docker Compose | Kubernetes |
| --- | --- | --- |
| Scope | One Docker host. | A cluster of nodes. |
| Failure handling | A restart policy only. | Self-healing, and moving work to another node. |
| Scaling | `up --scale app=3` on one host. | Autoscaling across nodes. |
| Updates | Recreate the containers, with a short downtime. | Rolling updates and rollbacks. |
| Networking | One private network and published ports. | Services, Ingress and network policies. |
| Configuration | `.env` and secret files. | ConfigMaps and Secrets. |
| Best for | Local development, tests, demos and small internal tools. | Production services. |

Use Compose to run what you need locally. Use [Kubernetes](lesson:kubernetes) when you must run like production, with [kind](lesson:kind) or [minikube](lesson:minikube) on your own machine. The tool **Kompose** converts Compose files into Kubernetes manifests as a starting point. Docker Swarm can also use Compose files, but few teams choose it today.

## Troubleshooting {#troubleshooting}

| Symptom | Likely cause and fix |
| --- | --- |
| The app cannot connect to the database on start. | `depends_on` has no `service_healthy`, or the app uses `localhost` instead of `db`. |
| `port is already allocated` | Another process uses the host port. Change the left side of `ports:`. |
| Changes in `.env` are not picked up. | Recreate the container with `up -d`. The environment is read when the container is created. |
| Data disappears. | You ran `down -v`, or the data folder is not on a volume. |
| The database image ignores new `POSTGRES_*` values. | Setup runs only on an empty data volume. Remove the volume to set it up again. |
| A container exits at once. | Run `docker compose logs <service>` and check the command and the healthcheck. |
| A bind mount gives "permission denied". | The user ID differs between host and container. Set `user:` or fix the ownership. |
| Services cannot reach each other. | They are on different networks. Put them on a shared network. |

Try it in the lab: [Docker Compose: start order, health and data](lab:compose-startup-order).

## Cheat sheet {#cheatsheet}

| Need | Do |
| --- | --- |
| start everything | `docker compose up -d` |
| rebuild after code change | `docker compose up -d --build` |
| see what is running | `docker compose ps` |
| view logs | `docker compose logs -f <service>` |
| shell into a service | `docker compose exec <service> sh` |
| stop, keep data | `docker compose down` |
| stop, delete data | `docker compose down -v` |
| check the final file | `docker compose config` |
| optional services | `profiles:` and `--profile <name>` |
| wait for readiness | `healthcheck` + `depends_on: condition: service_healthy` |
| connect between services | use the service name as the host |
| keep secrets out of Git | `.env` in `.gitignore`, `secrets:` files |

## Interview questions {#questions}

### [basic] What is Docker Compose and why use it? {#what-q}

Compose is a tool that defines and runs a multi-container app from one YAML file, `compose.yaml`.

- One command creates the network, the volumes and the containers for the app and its dependencies.
- A new developer starts the whole environment with `docker compose up`.
- It replaces long `docker run` commands.
- It documents the local environment in version control.

### [basic] How do containers in a Compose project reach each other? {#dns-q}

They use the service name.

- Compose creates a default network for the project and puts every service on it.
- Docker's built-in DNS turns each service name into the container's IP address. So the app connects to `db:5432`.
- `localhost` inside a container means the container itself. Using it for another service is a common mistake.

### [basic] What is the difference between `ports` and `expose`? {#ports-q}

`ports` publishes a port to the host. `expose` only documents it.

- `ports` (`"8080:8080"`, host side first) makes the container port reachable from outside Docker.
- `expose` tells other containers which port to use. Services on the same network can already reach any listening port, so you rarely need it.

### [basic] What is the difference between `docker compose down` and `down -v`? {#down-q}

`down` keeps the data and `down -v` deletes it.

- `down` stops and removes the containers and the network. Named volumes stay, so database data survives.
- `down -v` also removes the named volumes, which deletes the data.
- Use `-v` on purpose, when you want a clean start.

### [basic] Why is the version key not needed in modern Compose files? {#version-q}

The Compose Specification is one format that keeps evolving, and Compose V2 ignores the old `version:` field. It only prints a warning.

- A file is just `services`, `volumes`, `networks`, `secrets` and so on.
- The command is `docker compose`, the V2 plugin.
- The standalone `docker-compose` (V1) is end of life.

### [intermediate] Does `depends_on` wait until the database is ready? {#depends-on-q}

No, not by default. It waits only until the dependency container has **started**.

- To wait for readiness, give the dependency a `healthcheck` and use `depends_on` with `condition: service_healthy`.
- The app should still retry its connections, because a database can be unavailable for a moment at any time, not only at start-up.

### [intermediate] How do you persist database data between restarts? {#volumes-q}

Mount a named volume on the data folder and declare it under `volumes:`.

- For example, use `pgdata:/var/lib/postgresql/data`.
- Docker stores it outside the container file system, so it survives `down` and the re-creation of the container.
- Bind mounts also persist, but they depend on host paths and permissions.
- The setup scripts of an image run only when the volume is empty.

### [intermediate] How do you manage different settings for development and production? {#override-q}

Keep one base file and layer other files on top.

- `compose.override.yaml` is merged automatically. Put developer ports, bind mounts and debug options there.
- `-f compose.yaml -f compose.prod.yaml` selects the production settings.
- Variables come from `.env` or the shell.
- `docker compose config` shows the final result.
- Profiles switch optional services on and off.

### [intermediate] How do you handle secrets in Compose? {#secrets-q}

Do not hard-code them and do not commit `.env`.

- Use `secrets:` entries backed by files. Compose mounts them read-only at `/run/secrets/<name>`. The app reads them through `*_FILE` variables or by reading the file.
- Environment variables are easy, but `docker inspect` shows them.
- Beyond local development, use a secrets manager such as Vault, a cloud service or Kubernetes Secrets.

### [intermediate] What are Compose profiles? {#profiles-q}

A profile is a label on a service, such as `profiles: [debug]`, that makes the service optional.

- A service with no profile always starts.
- A service with a profile starts only when you pass `--profile debug` or set `COMPOSE_PROFILES`.
- They suit tools such as pgAdmin and Kafka UI, test helpers, and heavy stacks that most developers do not need every time.

### [intermediate] Compose or Testcontainers for integration tests? {#testcontainers-q}

Use Testcontainers for automated tests and Compose for the developer's long-running environment.

- Testcontainers creates containers from the test code. They use random ports, stay isolated for each test run and are removed afterwards. That suits CI and parallel builds.
- Compose suits the local environment and demos.
- Spring Boot 3.1 supports both with automatic connection setup (`@ServiceConnection` and `spring-boot-docker-compose`).

### [intermediate] Why is Compose not recommended for production clusters? {#prod-q}

Compose manages one host and offers only restart policies.

- It cannot schedule work across machines.
- It cannot heal itself when a host dies.
- It has no rolling updates and no autoscaling.
- Its networking and secret handling are limited.

For production on several nodes, use Kubernetes or a managed container service. Compose is still fine for small single-host deployments, internal tools and test environments.

### [intermediate] A container exits immediately after `docker compose up`. How do you investigate? {#debug-q}

Look at the exit code and the output first:

1. `docker compose ps -a` shows the exit code.
2. `docker compose logs <service>` shows the output.
3. `docker compose config` shows the configuration Compose really used.
4. `docker compose run --rm <service> sh` gives you a shell to experiment in.

The usual causes are:

- The command or entrypoint fails, for example a missing file or wrong arguments.
- A dependency was not ready.
- A port is already in use.
- An environment variable is missing.
- A bind mount has the wrong permissions.

### [deep] How does Compose handle scaling a service? {#scale-q}

`docker compose up --scale app=3` starts three copies on the same host. It has limits:

- You cannot publish the same host port for all of them. Use a port range or a reverse proxy.
- There is no real load balancer, only DNS round-robin on the service name.
- It helps you test that the app is stateless. It is not for production scaling, where you use an orchestrator and a load balancer.

### [deep] How would you wire Compose into the Spring Boot developer workflow? {#spring-workflow-q}

Let Boot start the dependencies for you.

1. Put the database, Redis and Kafka in `compose.yaml`.
2. Add `spring-boot-docker-compose` as a development dependency. Running the app from the IDE then starts the services, waits for them and sets up the connection beans. So `application.yml` needs no host or port.
3. Add Flyway for the schema and seed data.
4. Keep a second Compose profile that builds and runs the app image, so the container build is tested too.
5. Use Testcontainers in automated tests.

### [coding] Write a Compose file for a Spring Boot service with PostgreSQL and a healthcheck. {#coding-compose}

```yaml
name: payments

services:
  app:
    build: .
    ports: ["8080:8080"]
    environment:
      SPRING_DATASOURCE_URL: jdbc:postgresql://db:5432/payments
      SPRING_DATASOURCE_USERNAME: payments
      SPRING_DATASOURCE_PASSWORD: ${DB_PASSWORD:?set DB_PASSWORD in .env}
    depends_on:
      db:
        condition: service_healthy
    restart: unless-stopped

  db:
    image: postgres:16
    environment:
      POSTGRES_DB: payments
      POSTGRES_USER: payments
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes: [pgdata:/var/lib/postgresql/data]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U payments -d payments"]
      interval: 5s
      retries: 10

volumes:
  pgdata:
```

Explain these points:

- The app reaches the database as `db`.
- The app starts only when the healthcheck passes.
- The password comes from `.env`, and Compose fails with a clear message if it is missing.
- The data lives in a named volume.

### [coding] Add an optional pgAdmin service and a developer override. {#coding-override}

```yaml
# compose.override.yaml
services:
  app:
    ports: ["5005:5005"]
    environment:
      JAVA_TOOL_OPTIONS: "-agentlib:jdwp=transport=dt_socket,server=y,suspend=n,address=*:5005"
  pgadmin:
    image: dpage/pgadmin4
    profiles: [debug]
    environment:
      PGADMIN_DEFAULT_EMAIL: dev@example.com
      PGADMIN_DEFAULT_PASSWORD: dev
    ports: ["5050:80"]
```

Explain these points:

- The override file is merged automatically for developers.
- The debugger port is opened only on the local machine.
- pgAdmin starts only with `docker compose --profile debug up`.
