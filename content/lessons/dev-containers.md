---
title: Dev Containers — a reproducible development environment as code
nav: Dev Containers
slug: dev-containers
summary: What Dev Containers are and how devcontainer.json works: images, Features, lifecycle commands, Docker Compose services, prebuilds, Codespaces and the CLI, Docker-in-Docker vs the host socket, security and trust, and how they compare with Docker Compose, Testcontainers and local installs, with a Spring Boot setup and interview questions.
tags: [Dev Containers, Docker, VS Code, Codespaces, Developer experience, Spring Boot]
order: 44
topic: Containers / Docker
updated: 2026-11-30
subnav: true
---

"It works on my machine" usually means that your JDK, Maven, environment variables and database version differ from mine. A **Dev Container** moves the development environment itself into a container. A file in the repository describes that container. A new developer, a CI job or a cloud workspace then gets the same tools in minutes.

Interviewers ask questions like these:

- What is a dev container?
- How is it different from running the app in Docker?
- What is in `devcontainer.json`?
- What are Features?
- How do you add a database?
- What are the security risks?

This lesson builds on [Docker](lesson:docker) and [Docker Compose](lesson:docker-compose). Play the three scenes: reopening in a container, the configuration and lifecycle, and services, prebuilds and security.

```demo
name: devcontainer-walk
```

> **One sentence to remember:** *A dev container runs your editor's tools inside a container that `devcontainer.json` describes, so the whole team shares one environment and fixes a broken one by rebuilding it.*

## The problem and the idea {#idea}

Setting up a Java project often means installing the right JDK, Maven or Gradle, Node, Docker, database clients and environment variables. The README that explains all this is usually a little out of date. Laptops drift apart, onboarding takes a day, and some bugs appear on only one machine. On a bank's managed laptops, installing tools may also need approvals.

The **Dev Containers specification** (containers.dev) describes a development environment in a container. The file **`.devcontainer/devcontainer.json`** says:

- which image to use,
- which tools to add,
- which editor extensions to install,
- which ports to forward,
- which commands to run after the container is created.

Supporting tools read the file and give you a ready environment:

| Tool | Where the container runs |
| --- | --- |
| **VS Code Dev Containers extension** | On your local Docker, or on a remote Docker host. |
| **GitHub Codespaces** | On a cloud virtual machine, opened in the browser or in VS Code. |
| **JetBrains IDEs** (IntelliJ IDEA through remote development) | On local or remote Docker. |
| **`devcontainer` CLI** (`@devcontainers/cli`) | Anywhere, for scripts and CI. |
| **DevPod, Cursor and other editors** | On local, cloud or Kubernetes providers. |

This is not the same as running the *application* in Docker. The container holds the **development tools** and a mount of your source code. The app you are building runs inside it, or in other containers next to it, just as it would on your laptop.

## A first devcontainer.json {#first}

```jsonc
// .devcontainer/devcontainer.json
{
  "name": "payments-service",
  "image": "mcr.microsoft.com/devcontainers/java:1-21-bookworm",

  "features": {
    "ghcr.io/devcontainers/features/java:1": { "version": "21", "installMaven": "true", "mavenVersion": "3.9.9" },
    "ghcr.io/devcontainers/features/git:1": {},
    "ghcr.io/devcontainers/features/docker-in-docker:2": {}
  },

  "customizations": {
    "vscode": {
      "extensions": [
        "vscjava.vscode-java-pack",
        "vmware.vscode-boot-dev-pack",
        "redhat.vscode-yaml"
      ],
      "settings": { "java.configuration.updateBuildConfiguration": "automatic" }
    }
  },

  "forwardPorts": [8080, 5005],
  "portsAttributes": { "8080": { "label": "payments api", "onAutoForward": "notify" } },

  "containerEnv": { "SPRING_PROFILES_ACTIVE": "dev" },
  "remoteUser": "vscode",

  "postCreateCommand": "./mvnw -q -B dependency:go-offline"
}
```

Open the folder and choose **Reopen in Container**. The tool then does these things:

1. It builds the container.
2. It installs the Features and the extensions.
3. It mounts the workspace at `/workspaces/<repo>`.
4. It forwards the ports.
5. It runs `postCreateCommand`.

From then on, the terminal, the debugger and the language server all run inside the container.

## How it works {#how}

1. **Read** the configuration. It is `.devcontainer/devcontainer.json`, or `.devcontainer.json`, or several files in subfolders for a monorepo.
2. **Build or pull** the image, or start a Compose project.
3. **Apply the Features.** They are installed into the image in a fixed order.
4. **Create and start the container.** The workspace is mounted, and the user and environment are set.
5. **Install the editor server** inside it and connect. For VS Code this is the VS Code Server, and the extensions you listed run there.
6. **Run the lifecycle commands** and set up port forwarding.

You rebuild the container only when the configuration changes. Your code is not stored in the image. It is a **bind mount** of your folder, or a **volume** (see the next sections).

## Configuration building blocks {#config}

| Property | What it is for |
| --- | --- |
| **`image`** | A ready image. Microsoft publishes Java, Node, Python, .NET and universal images. |
| **`build`** (`dockerfile`, `context`, `args`) | Builds your own image, when you need system packages that Features do not cover. |
| **`dockerComposeFile`**, **`service`**, `runServices` | Uses a Compose project. The named service is the dev container, and the other services are its dependencies. |
| **`features`** | Reusable add-ons from a registry, with options: Java, Node, Docker, kubectl, Azure CLI, Terraform. |
| **`customizations.vscode`** | Editor extensions and settings. JetBrains and other editors have their own sections. |
| **`forwardPorts`**, `portsAttributes` | Ports to forward to `localhost`, with labels and behaviour. |
| **`containerEnv`**, `remoteEnv` | Environment variables for the whole container, or only for the tool's processes. |
| **`remoteUser`**, `containerUser` | The user inside the container. Prefer a user that is not root, such as `vscode`. |
| **`mounts`** | Extra mounts, for example a Maven cache volume or a read-only credentials folder. |
| **`runArgs`**, `capAdd`, `privileged` | Extra Docker flags. Use them sparingly. |
| **`hostRequirements`** | The minimum CPUs, memory and storage. |
| **`workspaceFolder`**, `workspaceMount` | Where the code appears inside the container, and how it is mounted. |

Variables such as `${localWorkspaceFolder}`, `${containerWorkspaceFolder}` and `${localEnv:NAME}` let the file refer to paths and to host environment variables.

## Features and Templates {#features}

A **Feature** is a small, versioned installer: a script plus some metadata. It is published as an OCI artifact, for example `ghcr.io/devcontainers/features/java:1`. It adds one tool, with options, to whatever base image you use. So you put an environment together instead of writing a long Dockerfile. You can host your own Features in an internal registry. For example, one Feature can install your company's CA certificates and Maven settings.

A **Template** is a starting `.devcontainer` folder, such as "Java" or "Java and PostgreSQL". The editor can add it to a new project. For a bank, an internal Template with an approved base image, proxies and certificates is a good way to standardise.

## Lifecycle commands {#lifecycle}

| Command | When it runs | Typical use |
| --- | --- | --- |
| `initializeCommand` | On the **host**, before the container is created. | Create a folder, or check that a token exists. |
| `onCreateCommand` | Once, when the container is first created. | Install system tools. |
| `updateContentCommand` | After the code changes, and in prebuilds. | Resolve dependencies. |
| `postCreateCommand` | Once, after creation, when user secrets are available. | `mvn dependency:go-offline`, or install Git hooks. |
| `postStartCommand` | Every time the container starts. | Start a background service. |
| `postAttachCommand` | Every time the editor attaches. | Print instructions. |

A command can be a string, an array, or an object of named commands that run in parallel. Keep commands **idempotent**, which means running them twice does no harm, and keep them quick. Slow work belongs in a prebuild.

## Adding a database: dev containers with Docker Compose {#compose}

A dev container often needs PostgreSQL, Redis or Kafka. Point `devcontainer.json` at a Compose file whose `app` service is the development container:

```jsonc
// .devcontainer/devcontainer.json
{
  "name": "payments-service",
  "dockerComposeFile": "compose.yaml",
  "service": "app",
  "workspaceFolder": "/workspaces/${localWorkspaceFolderBasename}",
  "forwardPorts": [8080],
  "remoteUser": "vscode",
  "features": { "ghcr.io/devcontainers/features/java:1": { "version": "21" } }
}
```

```yaml
# .devcontainer/compose.yaml
services:
  app:
    image: mcr.microsoft.com/devcontainers/java:1-21-bookworm
    volumes:
      - ..:/workspaces/payments:cached
    command: sleep infinity            # keep the dev container running; you start the app from the editor
    environment:
      SPRING_DATASOURCE_URL: jdbc:postgresql://db:5432/payments
    depends_on:
      db: { condition: service_healthy }
  db:
    image: postgres:16
    environment: { POSTGRES_DB: payments, POSTGRES_USER: payments, POSTGRES_PASSWORD: dev }
    volumes: [pgdata:/var/lib/postgresql/data]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U payments"]
      interval: 5s
volumes:
  pgdata:
```

The app runs in `app` and reaches the database as `db:5432`. The editor forwards `8080` to your browser. Compare this with [Docker Compose](lesson:docker-compose#spring), where the app stays on the host and only the dependencies are containers.

## Speed, volumes and prebuilds {#speed}

- **File speed.** On Windows and macOS, a bind mount of the host folder can be slow for build-heavy work. Use **"Clone Repository in Container Volume"** to keep the code in a Docker volume. It is fast, but you cannot see the files in the host file manager. Use a named volume for the Maven or Gradle cache too, for example `"mounts": ["source=maven-cache,target=/home/vscode/.m2,type=volume"]`.
- **Prebuilds.** Building Features and downloading dependencies on every machine wastes time. Build the image in CI with `devcontainer build --image-name registry/team/payments-dev:1.4` and push it. Then point `devcontainer.json` at it. The build settings travel as an image label. GitHub Codespaces also offers prebuilds on a schedule or on every push.
- **Resources.** The memory and CPU limits of Docker Desktop apply. Set `hostRequirements`, so Codespaces picks a machine that is big enough.
- **Dotfiles.** Editors can clone your personal dotfiles repository into each dev container, so your shell settings come with you.

## Running Docker inside a dev container {#docker}

Integration tests with Testcontainers, and image builds, need a Docker daemon.

| Approach | How it works | Trade-off |
| --- | --- | --- |
| **Docker-in-Docker** | The `docker-in-docker` Feature runs a separate daemon inside the container. | It is isolated from the host's containers. But it needs `privileged` mode and has its own image cache. |
| **Docker-outside-of-Docker** | The `docker-outside-of-docker` Feature mounts the host's `/var/run/docker.sock`. | It is simple and fast, and it shares the host cache. But it gives the container control of the host's Docker, which is effectively root on the host. |

On a managed bank laptop, security teams often prefer Docker-in-Docker, a remote Docker host, or rootless setups. Check the policy.

## Security and trust {#security}

- A dev container is code that runs on your machine, or in the cloud, close to your **source code and credentials**. The `devcontainer.json` of a repository can run commands. `initializeCommand` even runs on the host. So open unknown repositories with **workspace trust**, and read the file first.
- Use a **`remoteUser` that is not root** and avoid `privileged`. Mount only what you need, and read-only where possible. Mounting the Docker socket or your whole home folder makes the risk bigger.
- Keep **secrets out** of `devcontainer.json`. Use the secrets feature of the tool (Codespaces secrets), environment variables from the host (`${localEnv:...}`) or a vault. Never commit tokens.
- Pull base images from an **approved internal registry** and pin the versions or digests. Scan the dev image like any other image.
- A dev container **shares the host kernel**. Unlike a virtual machine, it is not a security wall against a malicious repository.

## Dev Containers compared {#compare}

| Approach | What it solves | Limits |
| --- | --- | --- |
| **Local installs** | You learn nothing new. | Machines drift apart, onboarding is long and versions conflict. |
| **Dev Containers** | One repeatable toolchain and editor setup for each repository. | You need Docker and an editor that supports them. There is some speed cost on macOS and Windows. |
| **[Docker Compose](lesson:docker-compose)** alone | It runs the dependencies, such as a database or Kafka. | It does not define the editor and toolchain. The app usually runs on the host. |
| **[Testcontainers](lesson:spring-testing)** | Throwaway dependencies inside automated tests. | It is not a development environment. |
| **Cloud workspaces (Codespaces, Gitpod)** | No local resources, instant onboarding and the same security controls for everyone. | Cost, a need for the network, and questions about where data is stored. |
| **Virtual machines** | Stronger isolation and a full OS. | They are heavy and slow, and hard to version in the repository. |
| **Nix and similar tools** | Very repeatable toolchains without containers. | A steeper learning curve. |

They combine well. The dev container provides the toolchain. Compose provides the services next to it. Testcontainers runs inside it for tests. See also [Spring Boot](lesson:spring-boot) for the application side.

## Troubleshooting {#troubleshooting}

| Symptom | Likely cause and fix |
| --- | --- |
| The build fails after you edit the config. | Run **Rebuild Container**, or "Rebuild Without Cache", and read the build log. |
| Files created in the container belong to root on the host. | Run as a non-root user and let the tool update the UID (`updateRemoteUserUID`), or fix the ownership of the mount. |
| Builds or file watching are very slow. | On macOS and Windows, use a container volume instead of a bind mount. |
| The port is not reachable. | Add it to `forwardPorts`. Check that the app listens on `0.0.0.0` and not only on `127.0.0.1`. |
| An extension is missing in the container. | List it under `customizations.vscode.extensions`. Extensions are installed for each container. |
| Git or SSH credentials do not work. | The tool forwards the agent and the Git credential helper. Check `ssh-add -l` on the host. |
| Docker commands fail inside the container. | Add the `docker-in-docker` or `docker-outside-of-docker` Feature. |
| It works locally but not behind the company proxy. | Pass the proxy variables through `containerEnv` and build args, and add the company CA certificate. |

Try it in the lab: [Dev containers: a new developer in minutes](lab:devcontainer-onboarding).

## Cheat sheet {#cheatsheet}

| Need | Do |
| --- | --- |
| a reproducible JDK and Maven | `image` + `features` (java, maven) in `devcontainer.json` |
| add tools without a Dockerfile | Features |
| database next to the app | `dockerComposeFile` + `service` |
| install dependencies once | `postCreateCommand` |
| open ports in the browser | `forwardPorts` |
| fast build on Windows or macOS | volume clone and a cache volume |
| quick start for everyone | prebuilt image from CI |
| run Docker in the container | docker-in-docker (isolated) or docker-outside-of-docker (host socket) |
| safe defaults | non-root user, no secrets in the file, approved images |
| scripted use | `devcontainer up`, `devcontainer exec` |

## Interview questions {#questions}

### [basic] What is a Dev Container? {#what-q}

A dev container is a development environment that runs in a container. A file in the repository, `devcontainer.json`, defines it.

- The editor connects to the container, so the JDK, build tools, extensions and settings are the same for every developer.
- It follows the Dev Containers specification.
- VS Code, GitHub Codespaces, JetBrains IDEs and the `devcontainer` CLI support it.

### [basic] What problem do Dev Containers solve? {#problem-q}

They solve environment drift and slow onboarding.

- Different tool versions and settings on each machine cause "works on my machine" bugs.
- A new developer spends a day installing and configuring tools.
- With a dev container, the environment is code. You clone, reopen in the container, and the right tools are there.
- You fix a broken environment by rebuilding it, not by debugging the host.

### [basic] How is a dev container different from running the application in Docker? {#vs-app-q}

They package different things.

- An application container packages the **app** so it can run. It is a runtime image with your jar.
- A dev container packages the **development tools**: JDK, Maven, debugger, language server and Git. It mounts your source code, so you edit, build and debug inside it.
- The app you develop runs inside it, or in sibling containers.

### [basic] What goes in devcontainer.json? {#content-q}

These are the main parts:

- The base `image`, or a `build` section, or a Compose file and service.
- `features` for tools.
- `customizations` for editor extensions and settings.
- `forwardPorts`.
- Environment variables.
- The `remoteUser`.
- Mounts.
- Lifecycle commands such as `postCreateCommand`.

The file can be `.devcontainer/devcontainer.json` or `.devcontainer.json`. A monorepo can have several.

### [basic] What are Dev Container Features? {#features-q}

Features are small, versioned, reusable installers. They are shared as OCI artifacts, for example `ghcr.io/devcontainers/features/java:1`.

- Each one adds a tool, with options, to any base image.
- They save you from keeping long Dockerfiles.
- Projects can share them.
- A team can publish its own in an internal registry.

### [intermediate] What are the lifecycle commands and in which order do they run? {#lifecycle-q}

`initializeCommand` runs first, on the host. Then these run inside the container, in this order:

1. `onCreateCommand`
2. `updateContentCommand`
3. `postCreateCommand`, once after creation
4. `postStartCommand`, on every start
5. `postAttachCommand`, each time the editor attaches

Use `postCreateCommand` for jobs such as downloading Maven dependencies. Keep commands idempotent. Slow work that others can share belongs in a prebuild.

### [intermediate] How do you give a dev container a database? {#database-q}

Use a Docker Compose file.

- Set `dockerComposeFile` and `service`, so the named service is the dev container.
- Define `db`, and Redis or Kafka, as other services on the same network.
- The app then connects to `db:5432`, and `forwardPorts` shows what you need in your browser.
- This is closer to production than a database installed on the host.

### [intermediate] How do Dev Containers compare with Docker Compose and Testcontainers? {#compare-q}

They do different jobs and work well together.

- Compose describes a set of services to run, usually the dependencies. The app often runs on the host. Compose does not define the editor and toolchain.
- Testcontainers starts throwaway dependencies from test code.
- A dev container defines the developer's toolchain and editor setup. It can use Compose underneath for services, and Testcontainers inside for tests.

### [intermediate] Why can a dev container be slow on macOS or Windows, and what helps? {#performance-q}

Docker Desktop runs containers in a VM. A bind mount of the host folder crosses a file-sharing layer. That is slow for tools that touch many files, such as Maven, Node and file watchers.

What helps:

- Keep the repository in a Docker volume ("Clone Repository in Container Volume").
- Put build caches in named volumes.
- Give Docker enough CPU and memory.
- Prebuild the image.

### [intermediate] What are prebuilds and why use them? {#prebuild-q}

A prebuild does the slow setup once in CI, so each developer does not repeat it. Building Features and installing dependencies on every machine takes minutes.

- It runs with `devcontainer build`, or with GitHub Codespaces prebuilds.
- It pushes the image to a registry, and `devcontainer.json` points to it.
- Opening the project then takes seconds.
- Everyone gets the same tested image, and its configuration travels as image metadata.

### [intermediate] How do you run Docker or Testcontainers inside a dev container? {#docker-q}

There are two ways.

- The `docker-in-docker` Feature runs its own daemon in the container. It needs privileged mode, and it is isolated.
- The `docker-outside-of-docker` Feature mounts the host Docker socket. It shares the host's images and containers.

The socket approach is simple and fast. But code in the container can then control the host's Docker, which is the same as root access on the host. So it needs a security decision.

### [deep] What are the security risks of Dev Containers? {#security-q}

An untrusted repository can run commands on your machine.

- A repository's `devcontainer.json` can run commands, including on the host through `initializeCommand`. So use workspace trust and read the file first.
- Privileged mode, the Docker socket and wide mounts weaken isolation.
- Containers share the host kernel.
- Keep secrets out of the file, use a non-root user, pin base images from an approved registry, and scan the image.
- For stronger isolation, use a remote or cloud workspace.

### [deep] How would you roll out Dev Containers to a team of banking developers? {#rollout-q}

Plan it in these steps:

1. Start with an internal Template and Features. They bake in the approved base image from the internal registry, the company CA certificates, the proxy settings and the Maven mirror.
2. Prebuild the image in CI on every change, and have `devcontainer.json` point to it.
3. Provide a Compose service set for PostgreSQL, Kafka and Redis.
4. Write down the Docker policy: Docker-in-Docker or a remote host.
5. Manage secrets through a vault, not through the file.
6. Offer a cloud workspace for locked-down laptops.
7. Measure the onboarding time before and after.

### [coding] Write a devcontainer.json for a Spring Boot service with Java 21, Maven, and port 8080. {#coding-basic}

```jsonc
{
  "name": "payments-service",
  "image": "mcr.microsoft.com/devcontainers/java:1-21-bookworm",
  "features": {
    "ghcr.io/devcontainers/features/java:1": { "version": "21", "installMaven": "true" }
  },
  "customizations": {
    "vscode": { "extensions": ["vscjava.vscode-java-pack", "vmware.vscode-boot-dev-pack"] }
  },
  "forwardPorts": [8080],
  "remoteUser": "vscode",
  "postCreateCommand": "./mvnw -q -B dependency:go-offline"
}
```

Explain these points:

- The base image.
- The Feature that pins Java and Maven.
- The extensions that are installed in the container.
- The forwarded port.
- The non-root user.
- The dependencies are fetched once after creation.

### [coding] Add PostgreSQL to the dev container with Docker Compose. {#coding-compose}

```jsonc
// .devcontainer/devcontainer.json
{
  "name": "payments-service",
  "dockerComposeFile": "compose.yaml",
  "service": "app",
  "workspaceFolder": "/workspaces/payments",
  "forwardPorts": [8080],
  "remoteUser": "vscode"
}
```

```yaml
# .devcontainer/compose.yaml
services:
  app:
    image: mcr.microsoft.com/devcontainers/java:1-21-bookworm
    volumes: ["..:/workspaces/payments:cached"]
    command: sleep infinity
    environment:
      SPRING_DATASOURCE_URL: jdbc:postgresql://db:5432/payments
    depends_on:
      db: { condition: service_healthy }
  db:
    image: postgres:16
    environment: { POSTGRES_DB: payments, POSTGRES_USER: payments, POSTGRES_PASSWORD: dev }
    healthcheck: { test: ["CMD-SHELL", "pg_isready -U payments"], interval: 5s }
```

Explain these points:

- `service` marks `app` as the dev container.
- `sleep infinity` keeps it alive while you run the app from the editor.
- The database is reachable as `db`.
- The password is a local development value only.
