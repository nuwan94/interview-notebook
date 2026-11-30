---
title: Docker — images, containers, Dockerfiles, networking and Compose
nav: Docker
slug: docker
summary: What a container really is, image layers and caching, writing a good Dockerfile (multi-stage, non-root, exec form), volumes, networking, Docker Compose, running the JVM in a container and image security, with animations and interview questions.
tags: [Docker, Containers, DevOps]
order: 42
topic: Containers / Docker
updated: 2026-11-30
subnav: true
---

Almost every Java or Spring Boot service ships as a container image. So interviewers ask what an image is, how layers and caching work, how you would write a Dockerfile for a Spring Boot app, and what goes wrong with the JVM inside a container. The next lesson, [Kubernetes](lesson:kubernetes), runs these images at scale. The services themselves come from [Spring Boot](lesson:spring-boot) and the [microservice patterns](lesson:microservice-patterns). Play the four scenes: image layers and cache, image versus container, networking and Compose, and multi-stage builds.

```demo
name: docker-walk
```

> **One sentence to remember:** *An image is a read-only package of your app, and a container is a running copy of it, so build small images, order the Dockerfile for the cache, and keep data in volumes.*

## What a container is {#container}

A container is **not a small virtual machine**. It is an ordinary Linux process, or a small group of processes, that the kernel keeps apart from everything else. Three kernel features do the work:

| Mechanism | What it does |
| --- | --- |
| **namespaces** | Give the process its own view of process ids, network, mounts, hostname and users. |
| **cgroups** | Limit and count how much CPU, memory and disk I/O the process uses. |
| **union file system** (overlayfs) | Stacks the read-only image layers and adds one writable layer on top. |

A virtual machine and a container compare like this:

| | Virtual machine | Container |
| --- | --- | --- |
| Isolation | It has its own kernel, run by a hypervisor. | It shares the host kernel and is walled off by namespaces. |
| Start time | Seconds to minutes. | Milliseconds to seconds. |
| Size | Gigabytes. | Megabytes. |
| Overhead | High. | Low. |
| Isolation strength | Stronger. | Weaker, because the kernel is shared. |

## Images, layers and registries {#images}

An image is built from **layers**. Each layer is a read-only set of file changes. A layer is named by the hash of its content (sha256), so Docker can cache it and share it between images.

An image is named `registry/repository:tag`, for example `eclipse-temurin:21-jre`. You can also name it by its **digest** (`@sha256:...`). A tag can be moved: `latest` may point to a different image tomorrow. A digest never changes. So pin a digest when you need the same build every time in production.

## The Dockerfile {#dockerfile}

```dockerfile
# syntax=docker/dockerfile:1
FROM maven:3-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml .
RUN mvn -q dependency:go-offline          # cached unless pom.xml changes
COPY src ./src
RUN mvn -q package -DskipTests

FROM eclipse-temurin:21-jre
RUN useradd --system --uid 10001 app
WORKDIR /app
COPY --from=build /src/target/payments.jar app.jar
USER app
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "app.jar"]
```

Each instruction does one job:

| Instruction | What it does | Notes |
| --- | --- | --- |
| `FROM` | Picks the base image and starts a stage. | Pick small, maintained images such as `-jre`, `-slim` or distroless. |
| `WORKDIR` | Sets the working folder. | It creates the folder if it is missing. |
| `COPY` / `ADD` | Copies files into the image. | Prefer `COPY`. `ADD` can also download URLs and unpack archives. |
| `RUN` | Runs a command while building and makes a layer. | Chain related commands and clean caches in the same `RUN`. |
| `ENV` | Sets an environment variable, in the image and at run time. | Do not use it for secrets. |
| `ARG` | Sets a variable for the build only. | It shows in the image history, so do not use it for secrets. |
| `EXPOSE` | Documents the port the app listens on. | It does **not** publish the port. |
| `USER` | Sets the user the app runs as. | Use a user that is not root. |
| `HEALTHCHECK` | Gives Docker a command that reports health. | Kubernetes ignores it and uses its own probes. |
| `ENTRYPOINT` / `CMD` | Sets what runs at start. | Use the **exec form**, which is a JSON array. |

**CMD and ENTRYPOINT.** `ENTRYPOINT` is the program that always runs. `CMD` gives it default arguments, and arguments to `docker run` replace them. For a service, write `ENTRYPOINT ["java", "-jar", "app.jar"]`.

**Shell form and exec form.** `CMD java -jar app.jar` runs through `/bin/sh -c`, so the shell becomes PID 1 and may not pass `SIGTERM` on to the JVM. `CMD ["java", "-jar", "app.jar"]` makes the JVM itself PID 1, so it can shut down cleanly.

## Layer caching {#caching}

Docker reuses a cached layer until it meets the first instruction whose inputs changed. From there it rebuilds every later layer. So list the instructions from the one that changes least to the one that changes most:

1. The base image.
2. System packages.
3. The dependency file (`pom.xml`).
4. The dependency download.
5. Your source code.

Add a `.dockerignore` with `target/`, `.git` and `.env`. It keeps the build context small, and files you do not need cannot break the cache.

## Multi-stage builds {#multistage}

A multi-stage build uses two stages. The first stage has the full JDK and Maven, and it builds the jar. The second stage is small, and it copies only the jar. The final image is smaller, pulls faster, has fewer known vulnerabilities and holds no source code or build tools.

Spring Boot gives you three other ways to build an image:

- `./mvnw spring-boot:build-image` uses Cloud Native Buildpacks and needs no Dockerfile.
- **Layered jars** (`java -Djarmode=tools extract --layers`) put the dependencies in their own cached layer.
- **Jib** builds an image without a Docker daemon.

## Running containers {#running}

![Docker architecture: client, daemon, registry](images/docker-architecture.png "The client sends commands to the Docker daemon, which builds, runs and pulls images and containers, and talks to a registry. | Docker architecture by dc, CC BY-SA 4.0, via Wikimedia Commons | https://commons.wikimedia.org/wiki/File:Docker-architecture.png")

```bash
docker build -t payments:1.4 .
docker run -d --name payments -p 8080:8080 -e SPRING_PROFILES_ACTIVE=prod --memory 1g payments:1.4
docker logs -f payments
docker exec -it payments sh
docker stop payments        # SIGTERM, then SIGKILL after 10 s
docker rm payments
```

`docker stop` sends `SIGTERM`, waits for a grace period, and then sends `SIGKILL`. `docker kill` sends `SIGKILL` at once. A container lives only as long as its main process. When PID 1 exits, the container stops.

## Storage {#storage}

| Type | Where it lives | Survives `docker rm`? | Use it for |
| --- | --- | --- | --- |
| writable layer | Inside the container. | No. | Scratch files only. |
| **volume** | In storage that Docker manages. | Yes. | Databases and other data you keep. |
| **bind mount** | A folder on the host. | Yes, because the folder belongs to the host. | Local development, so you see your source live. |
| **tmpfs** | In memory. | No. | Temporary secrets and caches. |

## Networking {#networking}

| Driver | How it behaves |
| --- | --- |
| `bridge` (default) | A private network on the host. Containers get internal IPs. You publish ports with `-p host:container`. |
| user-defined bridge or Compose network | Adds DNS, so containers reach each other **by name**. |
| `host` | The container uses the host network directly. There is no isolation and no port mapping. |
| `none` | The container has no network. |

Inside a container, `localhost` means the container itself. So an app reaches its database at `db:5432`, using the service name, and not at `localhost:5432`. Only the ports you publish with `-p` can be reached from outside the Docker host.

## Docker Compose {#compose}

Compose describes a multi-container app in one `compose.yaml` file and starts it with one command.

```yaml
services:
  app:
    build: .
    ports: ["8080:8080"]
    environment:
      SPRING_DATASOURCE_URL: jdbc:postgresql://db:5432/bank
    depends_on:
      db:
        condition: service_healthy
  db:
    image: postgres:16
    environment:
      POSTGRES_PASSWORD_FILE: /run/secrets/db_password
    volumes: [pgdata:/var/lib/postgresql/data]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
volumes:
  pgdata:
```

The everyday commands are `docker compose up -d`, `docker compose logs -f app` and `docker compose down`. Add `-v` to `down` to delete the volumes too.

`depends_on` on its own only sets the start order. To wait until the database is ready, use `condition: service_healthy`, or make the app retry its connection. Compose is for local development and tests. Production uses an orchestrator such as [Kubernetes](lesson:kubernetes).

## The JVM in a container {#jvm}

- Modern JVMs (Java 10 and later, and 8u191 and later) are **container-aware**. They read the memory and CPU limits of the cgroup and ignore the size of the host.
- Set the heap as a **percentage**: `-XX:MaxRAMPercentage=75`. If the heap takes the whole limit, nothing is left for **non-heap memory**: metaspace, thread stacks, direct buffers and the code cache. Then the kernel kills the container. This is `OOMKilled`, exit code **137**.
- The CPU limit decides how many processors the JVM sees (`availableProcessors`). That number sizes the garbage collector and the common thread pools. With a limit under 1 CPU, the JVM can pick the serial collector.
- A JVM starts slowly compared with a native app. You can use class data sharing, layered jars or [native images](lesson:spring-boot-3).
- Log to **stdout and stderr**, not to files. The platform collects those streams.

## Image security {#security}

- Run as a user that is **not root**. Add `--read-only` and drop Linux capabilities where you can.
- Use small, maintained base images, such as JRE-only or distroless. **Pin versions or digests.**
- **Never put secrets** in the image, in `ENV`, in `ARG` or in a layer. They stay in the history. Give them to the container at run time.
- Scan images for known vulnerabilities in CI with a tool such as Trivy or Grype, and rebuild often.
- Use multi-stage builds, so compilers and source code do not ship.

Try it in the lab: [Dockerfile layers, the build cache and multi-stage builds](lab:docker-layers-cache).

## Cheat sheet {#cheatsheet}

| Task | Command |
| --- | --- |
| build | `docker build -t name:tag .` |
| run in background with a port | `docker run -d -p 8080:8080 name:tag` |
| list containers (including stopped) | `docker ps -a` |
| logs | `docker logs -f name` |
| shell inside | `docker exec -it name sh` |
| stop, remove | `docker stop name`, `docker rm name` |
| see image layers | `docker history name:tag` |
| clean unused data | `docker system prune` |
| compose up, down | `docker compose up -d`, `docker compose down` |

## Interview questions {#questions}

### [basic] What is Docker and what problem does it solve? {#what-is-docker}

Docker packs an app and everything it needs into an image. That image runs the same way on a laptop, in CI and in production.

- It ends "works on my machine" problems.
- It makes deployments repeatable.
- Many isolated services can share one host cheaply.

### [basic] What is the difference between an image and a container? {#image-vs-container}

An image is a read-only template. A container is a running copy of it.

- The image holds the file system and the settings. It never changes.
- The container is a process with a thin writable layer on top of the image.
- You can start many containers from one image.
- Deleting a container does not delete the image.

### [basic] What is the difference between a container and a virtual machine? {#container-vs-vm}

A virtual machine runs its own operating system. A container shares the host kernel.

- A VM virtualises the hardware and runs a full kernel on a hypervisor.
- A container is walled off with namespaces and cgroups.
- So a container starts in seconds, uses less memory and is smaller.
- The wall around a container is thinner, so its isolation is weaker than a VM's.

### [basic] What are Docker layers and why do they matter? {#layers-q}

A layer is a read-only set of file changes. Every instruction that changes files creates one, and a hash names it.

- Docker caches layers and shares them between images.
- So builds and pulls are fast, and storage is used well.
- The order of the instructions decides how much is rebuilt after a change.

### [basic] What is the difference between CMD and ENTRYPOINT? {#cmd-vs-entrypoint}

`ENTRYPOINT` is the program that always runs. `CMD` is its default arguments.

- With no entrypoint, `CMD` is the default command.
- Arguments to `docker run` replace `CMD`, but not `ENTRYPOINT`.
- A typical service uses `ENTRYPOINT ["java", "-jar", "app.jar"]`, and `CMD` only for default flags.

### [basic] What is the difference between COPY and ADD? {#copy-vs-add}

`COPY` only copies local files. `ADD` copies too, and it can also do two extra things.

- It can download a URL.
- It can unpack a local tar archive.

Those extras make `ADD` less predictable, so use `COPY` unless you need them.

### [basic] Does EXPOSE publish a port? {#expose}

No. `EXPOSE` only documents which port the container listens on.

- To reach the port from the host, publish it at run time with `-p 8080:8080` (or `-P`).
- In Compose, use `ports:`.

### [basic] How do you persist data from a container? {#persist}

Use a **volume** (`-v pgdata:/var/lib/postgresql/data`) or a bind mount. The writable layer is deleted together with the container, so anything written there is lost.

### [basic] What is the difference between a volume and a bind mount? {#volume-vs-bind}

A volume is managed by Docker. A bind mount is a folder on the host.

- A volume lives in Docker's own storage and does not depend on the host folder layout. It is the preferred way to keep data.
- A bind mount maps an existing host path into the container. It is handy for development, but it depends on the host's folders and permissions.

### [basic] What is Docker Compose? {#what-is-compose}

Compose is a tool and a YAML format that starts several containers together. For example, it can run an app, a database and a cache with one `docker compose up`. It suits local development and integration tests. It is not a production orchestrator.

### [intermediate] How does Docker's build cache work, and how do you write a cache-friendly Dockerfile? {#cache-friendly}

Docker reuses a layer when the instruction and its inputs are unchanged, and every layer before it was reused. Inputs include the contents of copied files.

To write a cache-friendly Dockerfile:

1. Put the steps that rarely change first: the base image, the dependency file, the dependency download.
2. Copy your source and build last.
3. Add a `.dockerignore`.
4. Chain `RUN` commands that belong together.
5. Use BuildKit cache mounts for package caches.

### [intermediate] What is a multi-stage build and why use it? {#multistage-q}

A multi-stage build is a Dockerfile with several `FROM` lines. An early stage builds with heavy tools such as the JDK and Maven. The last stage copies only the result (`COPY --from=build ...`) onto a small runtime image.

The benefits are:

- A smaller image.
- Faster pulls.
- Fewer vulnerabilities.
- No source code or build secrets in the final image.

### [intermediate] Why use the exec form of CMD or ENTRYPOINT? {#exec-form}

With the exec form, the JVM receives stop signals. With the shell form, it does not.

- In shell form (`CMD java -jar app.jar`), Docker starts `/bin/sh -c ...`. The shell is PID 1 and may not pass `SIGTERM` on. After the grace period, the app is killed with no clean shutdown.
- In exec form (`["java", "-jar", "app.jar"]`), the JVM is PID 1 and gets the signals. So Spring Boot's graceful shutdown works.

### [intermediate] How do containers on the same host talk to each other? {#container-networking}

They talk by name over a user-defined network.

- On a user-defined bridge network, and in Compose, Docker provides DNS. A container reaches another one by its service or container name, such as `db:5432`.
- On the default bridge, you would need IP addresses or old-style links.
- `localhost` inside a container means the container itself. Using it to reach another service is a common mistake.

### [intermediate] A container exits immediately after start. How do you debug it? {#debug-exit}

Start with three commands:

1. `docker ps -a` shows the exit code.
2. `docker logs <name>` shows the output.
3. `docker inspect` shows the configuration.

The usual causes are:

- The main process finished or crashed.
- A setting or environment variable is missing.
- The `CMD` is wrong.
- The process went to the background as a daemon. A container lives only as long as PID 1.
- The non-root user lacks a permission.

Override the entrypoint with `--entrypoint sh` to explore the image.

### [intermediate] Why does a Java app get OOMKilled although -Xmx is below the container limit? {#oomkilled}

The JVM uses more memory than the heap: metaspace, thread stacks, direct and mapped buffers, the code cache, garbage collector structures and native libraries. If the heap plus all of that goes over the cgroup limit, the kernel's OOM killer ends the process. The exit code is 137.

To prevent it:

- Use `-XX:MaxRAMPercentage`, commonly 50 to 75.
- Leave headroom.
- Watch the non-heap memory.

### [intermediate] How do you keep secrets out of a Docker image? {#secrets}

Never put them in `ENV`, `ARG`, copied files or any layer. Layers keep history, and anyone who can pull the image can read it.

Give secrets to the container at run time instead:

- Environment variables from the orchestrator's secret store.
- Mounted secret files.
- BuildKit secret mounts (`RUN --mount=type=secret`) when the build needs one.

Also add `.env` to `.dockerignore`.

### [intermediate] What is the difference between ARG and ENV? {#arg-vs-env}

`ARG` lives only during the build. The running container does not have it, but it is visible in `docker history`. `ENV` is stored in the image and is set in every container started from it. Neither is safe for secrets.

### [intermediate] What does depends_on do in Compose, and what does it not do? {#depends-on}

It sets the start order and nothing more. It does not wait for the dependency to be **ready**.

To wait for readiness, add a `healthcheck` and use `depends_on` with `condition: service_healthy`. Or make the app retry its connection on startup.

### [intermediate] What is the difference between docker stop and docker kill? {#stop-vs-kill}

`stop` is polite and `kill` is not.

- `stop` sends `SIGTERM`, waits (10 seconds by default), then sends `SIGKILL`.
- `kill` sends `SIGKILL` at once, or another signal if you pass `-s`.

Prefer `stop`, so the app can finish the work it is doing.

### [deep] How do namespaces and cgroups provide container isolation? {#namespaces-cgroups}

Namespaces control what a process can see. Cgroups control what it can use.

- A namespace gives the process its own view of one kind of resource: PIDs, network, mounts, hostname (UTS), IPC and users.
- A cgroup limits and counts CPU, memory, I/O and the number of processes.
- With a layered root file system, these make a process look like a separate machine.
- All containers still share one kernel. So a kernel vulnerability can affect all of them.

### [deep] How does the overlay file system implement layers and copy-on-write? {#overlayfs}

It merges the read-only image layers and one writable top layer into a single view.

- A read finds the file in the highest layer that has it.
- A write to a file from a lower layer first copies the file up into the writable layer. This is copy-on-write.
- A delete writes a "whiteout" marker. The lower file is still there but hidden.
- So heavy writes to the container layer are slow, and the layer disappears with the container.

### [deep] What makes a container image reproducible, and what undermines it? {#reproducible}

An image is reproducible when the same Dockerfile gives the same result every time.

What helps:

- Pin base images by digest.
- Lock dependency versions.
- Use deterministic build steps.
- Avoid fetching floating versions from the network.

What breaks it: `latest` tags, `apt-get install` with no versions, timestamps and unpinned plugins.

### [deep] What risks come from running a container as root? {#root-risk}

If the app is hacked, the attacker is root inside the container. Add a kernel exploit, a bad mount or extra capabilities (`--privileged`, the Docker socket), and there is a path to the host.

To lower the risk:

- Run as a non-root user.
- Make the root file system read-only.
- Drop capabilities.
- Never mount `/var/run/docker.sock` into an app container.

### [deep] What are the trade-offs of JVM images: JRE, distroless, jlink and native image? {#jvm-images}

Each option trades size and speed against ease of use.

- A JRE image is the simple default.
- A distroless image has no shell and no package manager. The attack surface is smaller, but debugging is harder.
- `jlink` builds a trimmed runtime with only the modules you need.
- A GraalVM native image starts in milliseconds and uses little memory. But it builds slowly, limits reflection and has different peak performance ([Boot 3 and Spring 6](lesson:spring-boot-3)).

### [coding] Write a production Dockerfile for a Spring Boot service. {#coding-dockerfile}

```dockerfile
FROM maven:3-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml .
RUN mvn -q dependency:go-offline
COPY src ./src
RUN mvn -q package -DskipTests

FROM eclipse-temurin:21-jre
RUN useradd --system --uid 10001 app
WORKDIR /app
COPY --from=build /src/target/*.jar app.jar
USER app
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "app.jar"]
```

Explain these points:

- It is multi-stage, so the final image has no JDK or Maven.
- The dependency layer is cached, because `pom.xml` is copied before `src`.
- It runs as a non-root user.
- The entrypoint is in exec form.
- Memory is set by percentage.
- Settings are injected at run time.

### [coding] Write a Compose file for the app plus PostgreSQL with a healthcheck. {#coding-compose}

```yaml
services:
  app:
    build: .
    ports: ["8080:8080"]
    environment:
      SPRING_DATASOURCE_URL: jdbc:postgresql://db:5432/bank
      SPRING_DATASOURCE_USERNAME: bank
      SPRING_DATASOURCE_PASSWORD: ${DB_PASSWORD}
    depends_on:
      db:
        condition: service_healthy
  db:
    image: postgres:16
    environment:
      POSTGRES_USER: bank
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      POSTGRES_DB: bank
    volumes: [pgdata:/var/lib/postgresql/data]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U bank"]
      interval: 5s
      retries: 10
volumes:
  pgdata:
```

Explain these points:

- The password comes from an environment variable or a `.env` file that stays out of Git.
- The app reaches the database as `db`.
- The app waits until the healthcheck passes.
- The data survives `docker compose down`, because it is in a volume.

### [coding] This Dockerfile rebuilds slowly and the image is huge. Fix it. {#coding-fix-dockerfile}

```dockerfile
FROM maven:3-eclipse-temurin-21
COPY . /app
WORKDIR /app
RUN mvn package
CMD java -jar target/app.jar
```

Explain these fixes:

- Add a `.dockerignore`.
- Copy `pom.xml` and run `dependency:go-offline` **before** copying `src`, so the dependencies are cached.
- Use a multi-stage build and ship only the JRE and the jar.
- Run as a non-root user.
- Replace the shell-form `CMD` with an exec-form `ENTRYPOINT`.
- Pin the base image version.
