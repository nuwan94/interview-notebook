---
title: GitLab CI/CD — pipelines, runners, artifacts, rules and environments
nav: GitLab CI/CD
slug: gitlab-ci
summary: How GitLab CI/CD works and how to build a Java and Spring Boot pipeline with it, .gitlab-ci.yml with stages and jobs, runners and executors on Docker and Kubernetes, artifacts against cache, variables and protected secrets, rules and merge request pipelines, needs and DAG pipelines, include, extends and templates, environments and manual deployments, container registry and Kaniko, parent and child pipelines, and a comparison with Jenkins and GitHub Actions, with examples and interview questions.
tags: [GitLab, GitLab CI, CI/CD, Pipeline, Runner, YAML, DevOps]
order: 51
topic: CI/CD / Pipelines
updated: 2026-11-24
subnav: true
---

**GitLab CI/CD** is the pipeline system built into GitLab. GitLab also holds the repository, merge requests, the container registry, environments and security scanning, all in one place.

You describe the pipeline in a `.gitlab-ci.yml` file in the repository. Separate programs called **runners** run the jobs.

Interviews ask questions such as these:

- What are a stage, a job and a pipeline?
- What are a runner and an executor?
- How are artifacts and cache different?
- How do rules and merge request pipelines work?
- How do you protect secrets and production?
- How does `needs` make a pipeline faster, and how do you reuse configuration?
- How does GitLab compare with Jenkins?

The animation has four scenes: stages and jobs, runners, artifacts and cache, and rules.

```demo
name: gitlab-walk
```

> **One sentence to remember:** *`.gitlab-ci.yml` lists the jobs, runners run each one in a clean container, and artifacts carry the results between them.*

## The building blocks {#concepts}

| Term | Meaning |
| --- | --- |
| **Pipeline** | The whole run for one commit, merge request or schedule. |
| **Stage** | A phase, such as `build`, `test` or `deploy`. Stages run **in order**, and a stage starts only if the previous one succeeded. |
| **Job** | One unit of work with a `script`. Jobs in the same stage run **in parallel**. |
| **Runner** | A separate program that picks up jobs from GitLab and runs them. |
| **Executor** | The way a runner runs a job, for example `shell`, `docker`, `kubernetes` or `docker-machine`. |
| **Artifact** | Files that a job produces and **passes on** to later jobs and to the UI. |
| **Cache** | Files kept **between** pipelines to make jobs faster, such as downloaded dependencies. |
| **Variable** | A value that jobs can read. It can be predefined (`CI_COMMIT_SHA`), set at project, group or instance level, or be a file. |
| **Environment** | A named target, such as `staging` or `production`, with a history of deployments. |
| **Merge request (MR)** | GitLab's name for a pull request. It has its own pipelines and approval rules. |

## A first pipeline for a Spring Boot service {#first}

```yaml
# .gitlab-ci.yml
stages: [build, test, package, deploy]

default:
  image: maven:3.9-eclipse-temurin-21
  interruptible: true                         # a newer commit can cancel an old pipeline

variables:
  MAVEN_OPTS: "-Dmaven.repo.local=$CI_PROJECT_DIR/.m2/repository"

cache:
  key:
    files: [pom.xml]                          # a new cache when dependencies change
  paths: [.m2/repository]

build:
  stage: build
  script: mvn -B -DskipTests package
  artifacts:
    paths: [target/*.jar]
    expire_in: 1 week

unit-tests:
  stage: test
  script: mvn -B test
  artifacts:
    when: always                              # keep reports even when tests fail
    reports:
      junit: target/surefire-reports/TEST-*.xml

dependency-scan:
  stage: test
  script: mvn -B org.owasp:dependency-check-maven:check
  allow_failure: false

image:
  stage: package
  image: { name: gcr.io/kaniko-project/executor:debug, entrypoint: [""] }
  script:
    - /kaniko/executor --context "$CI_PROJECT_DIR" --dockerfile Dockerfile
        --destination "$CI_REGISTRY_IMAGE:$CI_COMMIT_SHORT_SHA"
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH

deploy-test:
  stage: deploy
  script: ./deploy.sh test "$CI_REGISTRY_IMAGE:$CI_COMMIT_SHORT_SHA"
  environment: { name: test }
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH

deploy-production:
  stage: deploy
  script: ./deploy.sh production "$CI_REGISTRY_IMAGE:$CI_COMMIT_SHORT_SHA"
  environment: { name: production }
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
      when: manual                            # a person presses play
```

How to read it (the first scene shows this):

- `unit-tests` and `dependency-scan` run **in parallel** in the `test` stage.
- `deploy-production` is a **manual** job. It waits until a person starts it.
- The image is tagged with the **commit SHA** (the commit's hash), not `latest`. It is built **once** and then deployed to every environment ([build once, promote](lesson:cicd-fundamentals#artifacts)).
- Every job gets a **fresh** container. Jobs share nothing except through artifacts and the cache.

## Runners and executors {#runners}

GitLab does not run your code. **Runners** do, as the second scene shows. A runner asks GitLab for jobs again and again (it polls). So a runner only needs **outbound** access to the server.

- **Scope.** *Shared* runners serve every project on the GitLab instance. *Group* runners serve one group. *Project* runners serve one project, which is useful for a restricted network or special hardware. GitLab matches runners and jobs by **tags**.
- **Executors:**
  - **shell** runs the job directly on the host. It is simple, but jobs share the machine and leave files behind.
  - **docker** runs each job in a **new container** made from the job's `image`. It can add `services`, such as a Postgres or Redis container for tests. This is the usual choice.
  - **kubernetes** runs each job as a **pod**. The jobs share the cluster's capacity, and builds can scale out.
  - **Autoscaling executors** start cloud VMs on demand, for capacity that grows and shrinks.
- **Building images.** With the Docker executor, `docker build` is hard to run safely. Use **Kaniko** or **Buildah**, which need no daemon and no special privileges. Use **Docker-in-Docker** only when you must, because it needs a privileged service container, which is a security trade-off.
- **Security.** A runner runs whatever the pipeline file says. Never run untrusted merge request code on a runner that has production access. Use **protected runners**, which run jobs from protected branches only, and use separate runners for build and for deploy.

## Artifacts and cache {#artifacts}

People mix these two up. The third scene shows the difference.

| | **Artifacts** | **Cache** |
| --- | --- | --- |
| Purpose | **Results** that later jobs or people need, such as a JAR or a test report. | A **shortcut** for dependencies, such as `.m2` or `node_modules`. |
| Scope | Passed to the **later jobs of the same pipeline**, and downloadable in the UI. | Reused by **later pipelines**, per key and per runner. |
| Reliability | Guaranteed. GitLab stores them. | **Best effort.** It may be missing, so a job must still work without it. |
| Control | `artifacts:paths`, `expire_in`, `reports` and `dependencies`. | `cache:key`, `cache:paths` and `policy`. |

Use artifacts for files that must **flow** through the pipeline. Use a cache, keyed on `pom.xml` or `package-lock.json`, for files that only make things **fast**. `artifacts:reports` (JUnit, coverage, SAST) shows the results inside the merge request.

## Variables and secrets {#variables}

- **Predefined variables** describe the current run. Examples are `CI_COMMIT_SHA`, `CI_COMMIT_BRANCH`, `CI_MERGE_REQUEST_ID`, `CI_REGISTRY_IMAGE`, `CI_PIPELINE_SOURCE` and `CI_JOB_TOKEN`.
- **Custom variables** go in the YAML for values that are not secret. Secrets go in the **project, group or instance settings**.
- **Masked** variables are hidden in job logs. The value must meet some format rules for this to work.
- **Protected** variables are given only to pipelines on **protected branches and tags**. So a merge request from a feature branch cannot read the production password.
- **File** variables write the value to a temporary file and give the job its path. They suit a kubeconfig or a certificate.
- **Environment-scoped** variables apply only to jobs for one environment. So `DB_URL` can differ between test and production.
- **Short-lived credentials are better than stored secrets.** The job gets an **ID token (OIDC)** from GitLab through `id_tokens:`. It exchanges the token with HashiCorp Vault or a cloud provider for temporary access. Then no long-lived key sits in the settings. See [authentication and tokens](lesson:authn-authz).
- Never `echo` a secret, and never commit one. Masking is a safety net, not a vault.

## Rules and merge request pipelines {#rules}

`rules:` decide **whether a job exists** in a pipeline. The fourth scene shows this. The older `only` and `except` keywords are replaced by `rules`.

```yaml
workflow:
  rules:                                              # which pipelines exist at all
    - if: $CI_PIPELINE_SOURCE == "merge_request_event"
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
    - if: $CI_COMMIT_TAG

unit-tests:
  script: mvn -B test                                 # no rules: runs in every pipeline above

deploy-production:
  script: ./deploy.sh production
  rules:
    - if: $CI_COMMIT_TAG =~ /^v\d+\.\d+\.\d+$/       # only a release tag
      when: manual
    - when: never
```

- A **merge request pipeline** (`merge_request_event`) runs the checks on the proposed change: build, tests and scans. It gives the author fast feedback, and it never deploys.
- GitLab can also **merge the change** with the target branch first and test the result. These are called merged results pipelines. It can also queue merges in a merge train. Both keep main green.
- A **branch pipeline** on the default branch builds the image and deploys to test automatically. Production stays `when: manual`.
- `rules:changes` runs a job only when certain files changed, which is useful in a monorepo. `rules:exists` checks that a file is present. `when` can be `on_success`, `manual`, `delayed` or `never`.
- A push can create two pipelines for the same commit: a branch pipeline and an MR pipeline. Avoid these **duplicate pipelines** with a `workflow:rules` block like the one above.

## Faster pipelines with `needs` {#needs}

By default, a job waits for the **whole previous stage** to finish.

`needs` turns the pipeline into a **graph**, called a DAG (directed acyclic graph). A job starts as soon as the jobs it needs have finished.

```yaml
image:
  stage: package
  needs: [build]            # does not wait for the slow tests
  script: ...

e2e-tests:
  stage: test
  needs: [build, image]     # and needs the image artifact too
```

Other ways to speed things up:

- Run independent jobs in the same stage, in parallel.
- Use `parallel: 4` or `parallel: matrix:` to split a test suite or to try several JDK versions.
- Make jobs `interruptible`, so a new push cancels old runs.
- Keep job images small and cached on the runner.
- Use the cache for dependencies.

## Reuse: `include`, `extends` and templates {#reuse}

With many repositories, copying YAML is the same trap as copying Jenkinsfiles. GitLab offers these tools:

```yaml
include:
  - project: 'platform/ci-templates'              # a central repository of approved pipelines
    ref: v3.2.0                                   # pinned, like a library version
    file: '/java/maven-service.yml'
  - template: Security/SAST.gitlab-ci.yml         # a GitLab-provided template

.java-job:                                        # a hidden template job (leading dot)
  image: maven:3.9-eclipse-temurin-21
  before_script: [java -version]

unit-tests:
  extends: .java-job                              # inherits the image and before_script
  script: mvn -B test
```

- **`include`** pulls in YAML from the same repository, another project, a remote URL or GitLab's own templates. Use `ref:` to **pin a version**.
- **`extends`** and YAML anchors reuse parts of jobs.
- **CI/CD components** are the modern form. They are a catalogue of versioned building blocks that take parameters through `inputs:`.
- **A central templates repository**, owned by a platform team, lets a bank put required jobs in every pipeline. Examples are SAST, dependency scanning, secret scanning and an SBOM. **Compliance pipelines** and **security policies** can *force* these jobs, even if a project tries to leave them out.

## Environments, deployments and approvals {#environments}

- **Environment.** `environment: name: production` records every deployment, the commit and pipeline behind it, and the person who started it. The UI shows what is deployed where. It also offers a **rollback**, by running a previous deployment again.
- **Protected environments** limit **who may deploy**, for example only the release group. They can also require **approvals** from several people, so the author cannot be the only approver. This is the **four-eyes** control a bank needs, and the platform enforces it.
- **Review apps** create a temporary environment for each merge request (`environment: name: review/$CI_COMMIT_REF_SLUG`, with `on_stop` to remove it). Reviewers can then try the change.
- **Deployment strategies** such as rolling, blue-green or canary run in the deploy job, or through a tool such as Argo CD or Helm ([deployment strategies](lesson:deployment-strategies)). GitLab can also **deploy to Kubernetes** through an agent that connects from inside the cluster. Then the cluster does not need to be reachable from outside.
- **Resource groups** (`resource_group: production`) make sure only one deployment to an environment runs at a time.

## Parent and child pipelines {#child-pipelines}

A big repository or a monorepo can split its pipeline.

- A **parent** pipeline triggers **child** pipelines with `trigger: include:`. Each child is defined in its own file. Often a child runs **only for the service that changed**, through `rules:changes`.
- **Multi-project pipelines** trigger a pipeline in another project, for example a separate deployment repository.

Both keep each YAML file small and let the parts run on their own.

## GitLab built-in features {#features}

Besides the pipeline engine, GitLab includes:

- a **container registry**, with images tagged by commit,
- a **package registry** for Maven and npm,
- **security scanners**: SAST, dependency, container and secret scanning, DAST and licence checks, with results in the merge request,
- **code quality** and **test reports**,
- **merge request approvals**, with code owners.

Having all of these in one tool means less glue between tools. Check which features your licence tier includes.

## Common problems {#problems}

- **The cache is treated as storage.** A job that needs the cache to pass fails when the cache is empty. Use artifacts for results.
- **Secrets are visible to merge requests.** Variables that are not **protected** reach any pipeline, including one from a branch that anyone can create. Protect them, and limit which runners can run which jobs.
- **Duplicate pipelines** run for a branch and its merge request. Add `workflow:rules`.
- **Pipelines are slow** because stages wait for each other. Use `needs`, parallel jobs, a good cache and small images.
- **`latest` image tags** in `image:` make builds impossible to repeat. Pin versions.
- **One giant YAML file** is hard to read. Split it with `include`, templates and child pipelines.
- **Docker-in-Docker in privileged mode** runs on shared runners. Prefer Kaniko or Buildah.
- **Artifacts never expire** and fill the storage. Set `expire_in`.

## GitLab CI against Jenkins and GitHub Actions {#compare}

| | GitLab CI/CD | Jenkins | GitHub Actions |
| --- | --- | --- | --- |
| Where it lives | Built into GitLab, as SaaS or self-managed. | A separate server that you run. | Built into GitHub. |
| Pipeline file | `.gitlab-ci.yml` | `Jenkinsfile` (Groovy) | `.github/workflows/*.yml` |
| Execution | Runners (shell, Docker, Kubernetes). | Agents. | Hosted or self-hosted runners. |
| Reuse | `include`, `extends` and components. | Shared libraries. | Reusable workflows and marketplace actions. |
| Model | Stages and jobs, plus a DAG with `needs`. | Stages written in Groovy. | Workflows, jobs and steps. |
| Strength | One platform, strong DevSecOps and environments. | The most flexibility, and a big set of plugins. | Tight GitHub integration and a large ecosystem. |
| Cost of upkeep | Low as SaaS, medium when self-managed. | The highest: you run the controller, the plugins and the agents. | Low. |

## In a bank {#bank}

- **Self-managed GitLab** inside the bank's network is common. The code, the pipelines and the registry never leave it. Runners sit in controlled network zones, and everything is under the bank's own audit.
- **Required pipelines.** A central templates project and compliance pipelines force the same security stages on every service. A team cannot remove the scan.
- **Four-eyes by configuration.** The bank uses protected branches, merge request approvals with **code owners**, approval rules that the author cannot satisfy alone, and **protected environments** with named deployers.
- **Evidence.** GitLab keeps the pipelines, job logs, test and scan reports, the deployment history of each environment and the audit events. A release can be traced from the merge request to production.
- **Separate runners.** Build runners have no production access. Protected deploy runners run only jobs from protected branches, with credentials from a vault or through OIDC.
- **Pinned and signed.** Template versions are pinned, base images come from an internal registry, images are signed, and each release has an SBOM.

Try it in the lab: [A GitLab CI pipeline: jobs, runners, cache and artifacts](lab:gitlab-ci-pipeline).

## Cheat sheet {#cheatsheet}

| Topic | Remember |
| --- | --- |
| Pipeline | Stages run in order, and the jobs inside a stage run in parallel. |
| File | `.gitlab-ci.yml`, in the repository. |
| Runner | A separate program that polls GitLab. It is shared, group or project scoped, and matched by tags. |
| Executor | docker (a container per job) or kubernetes (a pod per job). |
| Artifacts | Results passed between jobs. Set `expire_in`. |
| Cache | A best-effort speed-up between pipelines, keyed on the lock file. |
| Variables | Masked hides the value in logs. **Protected** limits it to protected branches. Use OIDC for short-lived secrets. |
| Rules | They decide whether a job exists. `workflow:rules` avoids duplicate pipelines. |
| MR pipeline | It builds, tests and scans, and never deploys. |
| needs | A DAG. A job starts when the jobs it needs have finished. |
| Reuse | `include` with `ref`, `extends`, templates and components. |
| Environments | Deployment history, protection, approvals and `resource_group`. |
| Images | Build with Kaniko, tag with `CI_COMMIT_SHORT_SHA`, never use `latest`. |
| Bank | Self-managed, required templates, code owners and protected environments. |

## Interview questions {#questions}

### [basic] What is GitLab CI/CD and what is `.gitlab-ci.yml`? {#what-q}

GitLab CI/CD is the continuous integration and delivery system built into GitLab.

The pipeline is defined in a `.gitlab-ci.yml` file in the repository. The file lists the stages and jobs, with their scripts, images, rules and artifacts.

GitLab creates a pipeline from the file for each push, merge request or schedule, and runners run the jobs. It is pipeline as code, so it is versioned and reviewed with the code.

### [basic] What are stages and jobs? {#stages-jobs-q}

- A **job** is one unit of work: a script that runs in a clean environment.
- A **stage** groups jobs. Stages run in the order they are listed, and the jobs of one stage run in parallel.

If a job in a stage fails, the next stage does not start, unless that job has `allow_failure`. With `needs`, a job can start earlier, as soon as the jobs it depends on are done.

### [basic] What is a GitLab runner? {#runner-q}

A runner is a separate application that asks GitLab for waiting jobs and runs them. The GitLab server itself runs no builds.

- A runner can be shared by all projects, by one group, or kept for one project.
- GitLab matches it to jobs by tags.
- It only needs outbound access to GitLab.

Its executor decides how it runs a job, for example in a shell, in Docker or on Kubernetes.

### [basic] What is the difference between artifacts and cache? {#artifacts-cache-q}

- **Artifacts** are the **results** of a job, such as a JAR or a test report. GitLab stores them, passes them to later jobs in the same pipeline, and lets people download them.
- A **cache** holds **dependencies**, such as the Maven repository, to speed up later pipelines. It is best effort and can be missing, so a job must work without it.

Use artifacts for what must flow through the pipeline. Use a cache, keyed on the lock file, only for speed.

### [basic] What is the difference between a branch pipeline and a merge request pipeline? {#mr-q}

- A **branch pipeline** runs for a push to a branch.
- A **merge request pipeline** runs for the proposed change in a merge request. It runs in the merge request's context, so it has merge request variables and shows reports in the merge request.

The usual setup: merge request pipelines run the build, tests and scans for quick feedback, and never deploy. The pipeline on the default branch builds the image and deploys, with production as a manual step.

### [basic] How are variables and secrets used? {#variables-q}

Values that are not secret go in the YAML `variables:` block. Secrets go in the project, group or instance settings, never in the repository.

- A **masked** variable is hidden in logs.
- A **protected** variable is given only to pipelines on protected branches and tags.
- A **file** variable holds a certificate or a kubeconfig.
- An **environment scope** limits a variable to one environment.

Short-lived credentials through an OIDC ID token are better than a stored secret.

### [intermediate] What do `rules` do and how do they differ from `only` and `except`? {#rules-q}

`rules` is a list of conditions that GitLab checks in order. The first match decides whether the job joins the pipeline, and with which `when`: `on_success`, `manual`, `delayed` or `never`.

Rules can test variables, changed files (`changes`) and whether files exist. They can also set variables.

`only` and `except` are the older, less flexible keywords. Do not mix them with `rules`.

A `workflow:rules` block decides which pipelines are created at all. It avoids duplicate branch and merge request pipelines.

### [intermediate] What does `needs` do? {#needs-q}

It builds a directed acyclic graph (DAG). A job with `needs` starts as soon as the listed jobs have finished. It does not wait for every job in the previous stage.

This shortens the pipeline when a stage mixes fast and slow jobs. `needs` can also control which artifacts a job downloads.

Stages still decide the display order, but `needs` decides the real order in which jobs run.

### [intermediate] How do you protect production deployments in GitLab? {#protect-q}

Combine several controls:

1. A **protected environment**, so only named roles or users may deploy. Require approvals from several people, so the author cannot approve alone.
2. A production job with `when: manual`, limited to the default branch or release tags.
3. Production secrets in **protected** variables, scoped to the production environment. Or fetch short-lived credentials through OIDC.
4. A **protected runner** that runs only jobs from protected branches.
5. A `resource_group`, so deployments do not overlap.

Keep the deployment history for audit.

### [intermediate] How do you reuse pipeline configuration across many projects? {#reuse-q}

- Put shared YAML in a central templates project, and `include` it with a pinned `ref`.
- Define hidden jobs, whose names start with a dot, and inherit them with `extends`.
- Or publish versioned CI/CD components that take inputs.

A platform team can then provide approved build, scan and deploy jobs. Compliance pipelines or security policies can make sure the required jobs run.

Pin the version of included templates, like a library. A change in a template affects every project that uses it.

### [intermediate] How do you build a Docker image in a GitLab pipeline safely? {#image-q}

Avoid a plain `docker build`, because it needs a Docker daemon.

- Use **Kaniko** or **Buildah**. They build images with no daemon and no special privileges.
- Push the image to the project's container registry, using `CI_REGISTRY_IMAGE` and a tag from `CI_COMMIT_SHORT_SHA`.
- Docker-in-Docker works, but it needs a privileged container. That is a security risk on shared runners.

Build only on the default branch or on tags, scan the image, and promote the same image to every environment.

### [intermediate] A pipeline takes 25 minutes. How do you make it faster? {#faster-q}

First measure which jobs are on the critical path, the longest chain of jobs that wait on each other. Then:

- Use `needs`, so jobs do not wait for a whole stage.
- Run independent jobs in parallel, and split big test suites with `parallel`.
- Cache the dependencies, with a key from the lock file.
- Use small, pre-built job images.
- Skip downloading artifacts a job does not need, with `dependencies` or `needs:artifacts`.
- Make jobs `interruptible`, so outdated pipelines are cancelled.
- Run slow jobs only in merge requests or at night, where that makes sense.
- In a monorepo, use `rules:changes`, so only the affected parts run.

### [intermediate] What are protected variables and why do they matter? {#protected-q}

A protected variable is given only to jobs that run on protected branches or tags.

Without this protection, anyone who can push a branch and edit `.gitlab-ci.yml` could print a secret in a job. With it, a feature branch, or a merge request from a branch that is not protected, cannot read production credentials.

Combine protected variables with protected runners and protected environments.

### [deep] Design the GitLab pipelines for a bank's microservice platform. {#design-q}

- **Central templates.** The platform team owns a templates project, versioned with tags. It defines the standard pipeline: build, unit tests, SAST, dependency, secret and container scanning, an SBOM, an image build with Kaniko, signing, and the deployment jobs.
- **Services.** Each service `include`s a pinned version and adds only its own details. Compliance pipelines make the security stages required.
- **Flow.** Merge request pipelines run the checks. The default branch builds one image, tagged with the commit SHA, and promotes it through test and UAT to production.
- **Production.** The production job is manual and runs in a protected environment. It needs approvals from a named group (four-eyes), and the protected branch has a code-owner review rule.
- **Runners.** Runners are short-lived Kubernetes pods in separate network zones. They get credentials from Vault through OIDC, and protected runners handle deployments.
- **Evidence and monitoring.** The deployment history, scan reports and audit events are kept as evidence. The team monitors pipeline duration and failure rate.

### [deep] How would you handle a monorepo with many services in GitLab CI? {#monorepo-q}

1. Use a parent pipeline with `rules:changes`. It triggers a **child pipeline** (`trigger: include:`) only for the services whose files changed. Each child has its own YAML, so every service keeps a small pipeline.
2. Share common behaviour with `include` and `extends`.
3. Use `needs` to order jobs that depend on each other.
4. Share a Maven or Gradle cache by key.
5. Run a full pipeline on a schedule, or on the release branch, to catch problems between services.

Two traps: `changes` must compare against the right base, so use merge request pipelines or `compare_to`. And a change to a shared library must also trigger the services that depend on it.

### [deep] How do runners create a security risk, and how do you reduce it? {#runner-risk-q}

A runner runs any command in the pipeline file. So anyone who can change that file, in a pipeline that uses the runner, can run code on it.

The risks are stolen secrets, access to the internal network, and runners that are reused with leftover state or privileged Docker.

Ways to reduce them:

- Use short-lived containers or pods.
- Avoid privileged mode, and use Kaniko instead of Docker-in-Docker.
- Keep separate runners for untrusted merge requests and for deployments.
- Use **protected runners** for protected branches only.
- Use tags to match jobs to the right runner.
- Limit the runners' network access.
- Use short-lived credentials through OIDC.
- Keep the runner software updated.

### [deep] Compare GitLab CI, Jenkins and GitHub Actions, and say when you would choose each. {#compare-q}

- **Jenkins** is a separate automation server that you run yourself. It has the most flexibility and plugins. It suits complex or old estates and strict on-premises control. The cost is running the controller and the plugins.
- **GitHub Actions** is built into GitHub. It has a big marketplace and little upkeep. It is the natural fit for teams centred on GitHub.
- **GitLab CI/CD** is part of an all-in-one platform: repository, registry, security scans, environments and approvals. It suits teams that want one tool with strong built-in DevSecOps, including a self-managed setup in a bank.

The practices are the same in all three: pipeline as code, build once and quality gates. So the choice depends on where the code lives, the compliance needs, and how much effort the team can spend on running the tool.

### [coding] Write a `.gitlab-ci.yml` that builds a Maven project with a dependency cache, runs tests with a JUnit report, and builds and pushes an image from the default branch only. {#coding-pipeline}

```yaml
stages: [build, test, package]

default:
  image: maven:3.9-eclipse-temurin-21
  interruptible: true

variables:
  MAVEN_OPTS: "-Dmaven.repo.local=$CI_PROJECT_DIR/.m2/repository"

cache:
  key: { files: [pom.xml] }
  paths: [.m2/repository]

build:
  stage: build
  script: mvn -B -DskipTests package
  artifacts:
    paths: [target/*.jar]
    expire_in: 1 week

test:
  stage: test
  needs: [build]
  script: mvn -B test
  artifacts:
    when: always
    reports:
      junit: target/surefire-reports/TEST-*.xml

image:
  stage: package
  needs: [build]
  image: { name: gcr.io/kaniko-project/executor:debug, entrypoint: [""] }
  script:
    - mkdir -p /kaniko/.docker
    - echo "{\"auths\":{\"$CI_REGISTRY\":{\"username\":\"$CI_REGISTRY_USER\",\"password\":\"$CI_REGISTRY_PASSWORD\"}}}" > /kaniko/.docker/config.json
    - /kaniko/executor --context "$CI_PROJECT_DIR" --dockerfile Dockerfile
        --destination "$CI_REGISTRY_IMAGE:$CI_COMMIT_SHORT_SHA"
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
```

How it works:

- The cache key comes from `pom.xml`, so it changes only when the dependencies change. The cache is only a speed-up.
- The JAR is an **artifact**, passed on to the next jobs.
- `needs` lets the image job start as soon as the build is done, without waiting for the tests.
- The JUnit report is uploaded even when tests fail (`when: always`), and it shows in the merge request.
- Kaniko builds without a Docker daemon. It uses the job's own registry credentials. GitLab provides `CI_REGISTRY_USER` and `CI_REGISTRY_PASSWORD`, so nothing is stored.
- The image is tagged with the commit SHA.
- `rules` stops merge requests from publishing images.

Add `workflow:rules`, so a push does not create both a branch pipeline and a merge request pipeline.

### [coding] Add a manual, protected production deployment that only runs for a release tag and cannot overlap. {#coding-deploy}

```yaml
deploy-production:
  stage: deploy
  image: bitnami/kubectl:1.30
  environment:
    name: production
    url: https://payments.example-bank.com
  resource_group: production                     # one production deployment at a time
  id_tokens:
    VAULT_ID_TOKEN:
      aud: https://vault.example-bank.com        # short-lived identity, no stored password
  script:
    - ./scripts/get-kubeconfig.sh "$VAULT_ID_TOKEN"
    - kubectl set image deployment/payments payments="$CI_REGISTRY_IMAGE:$CI_COMMIT_SHORT_SHA"
    - kubectl rollout status deployment/payments --timeout=180s
  rules:
    - if: $CI_COMMIT_TAG =~ /^v\d+\.\d+\.\d+$/    # only a release tag, never a branch
      when: manual
    - when: never
```

How it works:

- The job exists only for a release tag, and it waits for a person.
- The **protected environment** `production` is configured in the project settings. It limits who may press play and requires approvals, which gives four-eyes.
- The `resource_group` makes deployments run one at a time.
- The **ID token** is exchanged in Vault for temporary credentials. No long-lived cluster key is stored in a variable.
- `kubectl rollout status` fails the job if the new version does not become healthy. That is the signal to roll back to the previous deployment from the environment page.
- The deployed image is exactly the one that was built and tested earlier. It is not rebuilt.

### [coding] Write reusable pipeline configuration: a central template and a service that uses it with `include` and `extends`. {#coding-reuse}

```yaml
# project platform/ci-templates, file java/maven-service.yml
.maven-job:
  image: maven:3.9-eclipse-temurin-21
  cache:
    key: { files: [pom.xml] }
    paths: [.m2/repository]
  variables:
    MAVEN_OPTS: "-Dmaven.repo.local=$CI_PROJECT_DIR/.m2/repository"

maven-test:
  extends: .maven-job
  stage: test
  script: mvn -B test
  artifacts:
    when: always
    reports: { junit: target/surefire-reports/TEST-*.xml }

dependency-scan:
  extends: .maven-job
  stage: test
  script: mvn -B org.owasp:dependency-check-maven:check
```

```yaml
# a service's own .gitlab-ci.yml
include:
  - project: 'platform/ci-templates'
    ref: v3.2.0                       # pinned, upgraded on purpose
    file: '/java/maven-service.yml'

stages: [test, deploy]

deploy-test:
  stage: deploy
  script: ./deploy.sh test "$CI_COMMIT_SHORT_SHA"
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
```

How it works:

- The platform team owns the hidden `.maven-job` and the test and scan jobs. Every service gets the same build image, the same cache and the required security scan.
- The service adds only its own deploy job.
- The `ref` is pinned to a version. A change to the template does not silently change every pipeline. An upgrade is a deliberate, reviewed commit.

In a regulated setting, a compliance pipeline or a security policy would also force the scan job to exist, even if a project left out the `include`.
