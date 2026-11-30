---
title: Jenkins — controller, agents, Jenkinsfile and shared libraries
nav: Jenkins
slug: jenkins
summary: How Jenkins works and how to use it well for Java and Spring Boot builds, the controller and agent architecture, freestyle and pipeline jobs, declarative and scripted Jenkinsfiles with stages, steps, post, environment, parameters, when and parallel, multibranch pipelines and webhooks, agents on Kubernetes, credentials, shared libraries, plugins, security and maintenance, common problems, and how a bank runs it with approvals and audit evidence, with examples and interview questions.
tags: [Jenkins, Jenkinsfile, CI/CD, Pipeline, Groovy, Build, DevOps]
order: 50
topic: CI/CD / Pipelines
updated: 2026-11-24
subnav: true
---

**Jenkins** is the best-known open-source automation server. It is older than most CI tools. A huge set of plugins makes it very flexible.

It is still very common in banks and large companies. You can host it yourself, lock it down, and connect it to almost anything.

Interviews ask questions such as these:

- What are the controller and the agents?
- How is a Jenkinsfile built up, and how are declarative and scripted pipelines different?
- How does a multibranch pipeline work?
- How are secrets handled, and what is a shared library?
- How do you scale and secure Jenkins, and what goes wrong with it?

The animation has four scenes: the architecture, a declarative pipeline, multibranch pipelines and shared libraries, and credentials.

```demo
name: jenkins-walk
```

> **One sentence to remember:** *The controller plans the builds, agents run them, and the Jenkinsfile in the repository says what to run.*

## Architecture {#architecture}

- **Controller** (once called the master). This is the central server. It holds the web UI, the job settings, the build history, the build queue, the plugins and the security settings. It decides **what runs where**. It should not run builds itself. Set its executors to zero, so heavy or untrusted build code cannot touch it.
- **Agent** (also called a *node*). This is a machine, VM, container or pod that connects to the controller and runs the steps. Agents have **labels**, such as `maven`, `linux` or `docker`, and a job asks for a label.
- **Executor.** This is a slot on an agent that runs one build at a time. An agent with 4 executors runs 4 builds in parallel.
- **Workspace.** This is the folder on the agent where the code is checked out and built. It is on the agent's own disk, and agents do not share it.
- **Build queue.** Builds wait here until an executor with the right label is free.
- **Job** (or project). This is a unit of work. A **build** is one run of a job, with a number, a log and results.
- **Connection.** An agent connects to the controller by **WebSocket** or **inbound TCP (JNLP)**, or the controller starts it over SSH. Inbound agents pass through firewalls more easily.
- **State.** The settings and the build history live in `JENKINS_HOME` on the controller's disk. It must be **backed up**. Ideally the settings are also kept **as code** (see below), so a lost controller can be rebuilt.

**Agents on Kubernetes.** With the Kubernetes plugin, the controller creates **one pod per build** from a pod template. The template lists containers, for example for maven, docker and kubectl. The steps run in the pod, and then the pod is deleted.

This has three benefits:

- Every build gets a clean environment that is the same each time.
- There is no hand-built "snowflake" agent to maintain.
- Capacity grows and shrinks with demand ([Kubernetes](lesson:kubernetes)).

Docker agents use the same idea. `agent { docker { image 'maven:3.9-eclipse-temurin-21' } }` runs the stage inside that image.

## Kinds of jobs {#jobs}

| Type | What it is | Use it for |
| --- | --- | --- |
| **Freestyle** | A job configured through a form in the UI. | Old jobs and quick experiments. It is hard to version and review. |
| **Pipeline** | The steps come from a `Jenkinsfile`, or from a script typed into the job. | One pipeline for one repository or branch. |
| **Multibranch pipeline** | It scans a repository and creates a pipeline for each branch and pull request that has a `Jenkinsfile`. | The normal choice for application repositories. |
| **Organization folder** | It scans a whole GitHub or GitLab organisation and creates a multibranch job for each repository. | Many repositories that follow the same conventions. |

The rule is **pipeline as code**. The definition lives in the repository. It is reviewed with the code, versioned, and can differ per branch when needed ([CI/CD fundamentals](lesson:cicd-fundamentals#as-code)). Jobs configured in the UI drift over time, and nobody can review them.

## The Jenkinsfile {#jenkinsfile}

There are two syntaxes. Both are based on Groovy.

| | **Declarative** | **Scripted** |
| --- | --- | --- |
| Starts with | `pipeline { ... }` | `node { ... }` |
| Structure | Fixed sections, such as `agent`, `stages`, `post` and `options`. | Free-form Groovy code. |
| Validation | Jenkins checks it before the run. | Errors appear while it runs. |
| Flexibility | Limited, with an escape hatch: `script { }`. | Unlimited. |
| Recommended | **Yes, it is the default.** | Only for logic that declarative cannot express. |

Here is a declarative pipeline for a Spring Boot service:

```groovy
pipeline {
    agent { label 'maven' }

    options {
        timeout(time: 30, unit: 'MINUTES')       // never let a build hang forever
        disableConcurrentBuilds()                // one build per branch at a time
        buildDiscarder(logRotator(numToKeepStr: '30'))
    }

    environment {
        IMAGE = "registry.example.com/payments:${env.GIT_COMMIT.take(8)}"
    }

    stages {
        stage('Build and test') {
            steps { sh 'mvn -B clean verify' }
            post { always { junit '**/target/surefire-reports/*.xml' } }
        }
        stage('Quality') {
            parallel {
                stage('Static analysis') { steps { sh 'mvn -B sonar:sonar' } }
                stage('Dependency scan') { steps { sh 'mvn -B org.owasp:dependency-check-maven:check' } }
            }
        }
        stage('Image') {
            when { branch 'main' }                // only the main branch publishes
            steps {
                withCredentials([usernamePassword(credentialsId: 'registry-creds',
                        usernameVariable: 'USER', passwordVariable: 'PASS')]) {
                    sh '''
                      echo "$PASS" | docker login registry.example.com -u "$USER" --password-stdin
                      docker build -t "$IMAGE" . && docker push "$IMAGE"
                    '''
                }
            }
        }
        stage('Approval') {
            when { branch 'main' }
            steps { input message: "Deploy ${env.IMAGE} to production?", submitter: 'release-managers' }
        }
        stage('Deploy') {
            when { branch 'main' }
            steps { sh './deploy.sh production "$IMAGE"' }
        }
    }

    post {
        failure { echo 'Build failed: notify the team' }
        cleanup { cleanWs() }                     // always clean the workspace at the end
    }
}
```

The sections you must know:

- **`agent`** says where to run. It can be `any`, a label, a Docker image or a Kubernetes pod template. It can also be `none` at the top, with an agent chosen for each stage.
- **`stages`, `stage` and `steps`** hold the work, in order. A stage is a named block. Steps are the actions inside it, such as `sh`, `bat`, `junit`, `archiveArtifacts`, `input` and `withCredentials`.
- **`post`** runs after a stage or the whole pipeline, depending on the result. Its conditions are `always`, `success`, `failure`, `unstable`, `changed` and `cleanup`.
- **`environment`** sets variables, and can bind credentials by their id.
- **`parameters`** are values the user enters when starting a build.
- **`options`** set timeouts, retries, how many old builds to keep, and whether builds may run at the same time.
- **`triggers`** start the pipeline on a cron schedule, by `pollSCM`, or after an upstream job.
- **`when`** runs a stage only when a condition holds. The condition can be a branch, a tag, an expression, a changed path or an environment variable.
- **`parallel`** runs stages at the same time. `matrix` runs a combination, such as several JDK versions.
- **`input`** pauses for a human approval. A `submitter` limits who may approve, and Jenkins records who did.
- **`script { }`** is a block of scripted Groovy inside a declarative pipeline, for loops or complex logic.

Two warnings about Groovy:

1. **Keep the Groovy short and about coordinating the work.** Pipeline code runs on the **controller**, in a sandbox. Jenkins also **serialises** it (saves its state) so the build can survive a restart. This is called CPS. Put the real work in shell scripts, Maven or Gradle tasks that run on the agent.
2. **Use single quotes for secrets in `sh`**, for example `'$PASS'`. In a double-quoted string, Groovy fills in the value itself. The secret then appears in the process list and in the log.

## Triggers, multibranch and webhooks {#multibranch}

- **Webhook (preferred).** The Git server calls Jenkins when someone pushes or a pull request changes. Builds start at once, and Jenkins does not need to poll.
- **Poll SCM.** Jenkins asks the repository for changes on a schedule. It is simple, but wasteful and slow to react. Use it only where webhooks cannot reach Jenkins.
- **Cron.** This starts builds at set times, for nightly builds and scheduled scans.
- **Upstream and downstream.** One job starts another when it succeeds.
- **Multibranch pipeline** (the third scene). The job **scans** the repository. It creates a pipeline for every branch and pull request that has a `Jenkinsfile`, and removes it when the branch is deleted. Results appear as **status checks** on the pull request, and branch protection can require them. Use `when { branch 'main' }` or `when { changeRequest() }` to decide what runs where. Then pull requests only build and test, while only `main` publishes and deploys.

## Shared libraries {#shared-libraries}

With dozens of services, copying the same stages everywhere leads to drift. The copies slowly become different.

A **shared library** is a Git repository of Groovy code that pipelines import:

```groovy
// repository "jenkins-shared-library": vars/buildJavaService.groovy
def call(Map config = [:]) {
    pipeline {
        agent { label 'maven' }
        stages {
            stage('Build and test') { steps { sh "mvn -B verify ${config.mavenArgs ?: ''}" } }
            stage('Image') {
                when { branch 'main' }
                steps { sh "./build-image.sh ${config.imageName}" }
            }
        }
    }
}
```

```groovy
// a service's Jenkinsfile
@Library('company-pipeline@v3') _
buildJavaService(imageName: 'payments', mavenArgs: '-Pintegration')
```

A fix in the library reaches every service. But a bug there also breaks every pipeline at once. So treat the library like a product:

- **Version it.** Pin `@v3`, not a branch that moves.
- Test it, document it, and review every change.
- Keep it small, and let teams override a stage when they need to.

## Credentials and secrets {#credentials}

The fourth scene shows the rule: **secrets live in the Jenkins credentials store, and the Jenkinsfile only names their id**.

- **Types.** A credential can be a username and password, a secret text, an SSH key, a certificate or a secret file.
- **`withCredentials([...])`** puts the secret into variables only inside its block. Jenkins **masks** the value in the console log, which means it prints stars instead. Masking is only a safety net. Base64 encoding or splitting the value defeats it.
- **Scope.** Limit each credential to a folder or a team, so a job can only use its own. Also limit who can create and view credentials.
- **Short-lived credentials.** Prefer a pipeline that gets a cloud token through a role or OIDC, or reads from **HashiCorp Vault** or a cloud secret manager at run time. Then nothing long-lived is left to leak ([cryptography](lesson:cryptography)).
- **Never** print `env`, never pass secrets as command-line arguments (other processes can see them), never commit them, and never let pull requests from forks use credentials.

## Plugins {#plugins}

Plugins give Jenkins its reach. Examples are Git, Pipeline, Kubernetes, Credentials, JUnit, SonarQube, Blue Ocean, Role-based authorisation and Configuration as Code. They are also its biggest maintenance burden.

- **Each plugin is a dependency** with its own security history. Install only what you use, and remove the rest. Keep them updated, and try updates on a test instance first.
- **Updates can break pipelines.** So **pin and test** each upgrade. Keep the controller's list of plugins in code, in a `plugins.txt` file.
- **Call tools directly** where you can. A plain `sh 'mvn ...'` is better than a plugin wrapper, because the build then runs the same on a laptop and in Jenkins.

## Security and operations {#security}

- **Sign-in and permissions.** Connect Jenkins to the company identity provider (LDAP, or single sign-on with OIDC or SAML). Turn on **role-based access** with the Role Strategy or Matrix plugin. Never allow anonymous access.
- **Hardening the controller.** Give the controller zero executors. Turn on the agent-to-controller access rules. Use the **script approval** feature for sandboxed Groovy. Keep CSRF protection on, serve HTTPS behind a reverse proxy, and install the security fixes that Jenkins publishes quickly.
- **Isolated agents.** Untrusted code, such as pull request builds, should run on **short-lived, restricted agents** that have no access to production credentials.
- **Configuration as Code (JCasC).** The controller's settings (security, agents, references to credentials, tools) are written in a YAML file in Git. A controller can then be recreated exactly, and every change is reviewed.
- **Backups and upgrades.** Back up `JENKINS_HOME`. Use the **LTS** (long-term support) releases. Upgrade often and in small steps.
- **Monitoring.** Watch the queue length, how many agents are available, the free disk space (build history and workspaces) and the age of the plugins. Remove old builds with a `buildDiscarder`.
- **High availability.** The open-source controller is a single instance. Reliability comes from fast recovery (JCasC, backups and a persistent volume), and from keeping the work on agents you can replace.

## Common problems {#problems}

- **A pipeline that is mostly Groovy.** It is slow, fragile and hard to test. Move the logic into scripts or the build tool.
- **Snowflake agents** with tools installed by hand. Use containers or pod templates, so every build starts from a defined image.
- **Too many plugins and an old controller.** These bring known vulnerabilities and upgrades that break things.
- **Credentials printed in logs**, or passed through Groovy string interpolation.
- **Shared workspaces and leftover files** between builds. Clean the workspace with `cleanWs()`, and build in containers.
- **A flaky or slow pipeline**, because everything runs in one long sequence. Run independent stages in `parallel` and cache dependencies. For deploy stages, use `disableConcurrentBuilds` plus `milestone`, so an older build does not overwrite a newer one.
- **Jobs edited in the UI**, which nobody can review or reproduce.
- **One overloaded controller** that also runs builds. Keep its executors at zero, and add agents instead.

## Jenkins in a bank {#bank}

- **Why banks keep it.** It is self-hosted and auditable. It works inside restricted networks, and it connects to older internal systems that a SaaS tool cannot reach.
- **Approval and four-eyes.** The `input` step, limited to a named group, gives segregation of duties. Branch protection and required reviewers on the repository add to it. Only the pipeline holds the production credentials.
- **Audit evidence.** Jenkins archives the build logs, the test and scan reports, the artifact's version and checksum, and the approver's identity with the build (`archiveArtifacts`, `fingerprint`). A change can then be traced from a commit to production.
- **A controlled shared library.** The approved pipeline steps (build, scan, sign, deploy) live in a protected, versioned library. Every service goes through the same required gates, and teams cannot quietly skip the security scan.
- **Isolated agents and network zones.** Build agents sit in a separate zone. Deployment agents reach production only during the deploy stage. Secrets come from a vault.
- **Compliance.** There are regular reviews of who has which role, a written upgrade and backup procedure, and a fixed list of allowed plugins.

## Jenkins against other tools {#compare}

| | Jenkins | GitHub Actions | GitLab CI |
| --- | --- | --- | --- |
| Hosting | You host it yourself. | SaaS, or your own runners. | SaaS, or self-managed. |
| Pipeline file | `Jenkinsfile` (Groovy) | YAML in `.github/workflows` | `.gitlab-ci.yml` |
| Extensibility | A very large set of plugins. | A marketplace of actions. | Built-in features and templates. |
| Setup and upkeep | You run the controller, the plugins and the agents. | Managed for you. | Managed for you, or by you. |
| Best fit | Complex, regulated, on-premises estates. | Teams centred on GitHub. | Teams that use GitLab as one platform. |

The tool matters less than the practice. Pipeline as code, building once, quality gates and fast feedback apply to all of them.

Try it in the lab: [A Jenkins pipeline: controller, agents, credentials](lab:jenkins-pipeline-agents).

## Cheat sheet {#cheatsheet}

| Topic | Remember |
| --- | --- |
| Controller | It schedules builds, stores history and serves the UI. Give it zero executors, and back up `JENKINS_HOME`. |
| Agent | It runs the steps and is picked by label. Prefer short-lived pods or containers. |
| Executor | One build slot on an agent. |
| Job type | Use a multibranch pipeline for application repositories. |
| Jenkinsfile | Use declarative by default, and keep it in the repository. |
| Sections | `agent`, `stages`, `steps`, `post`, `environment`, `options`, `when`, `parallel` and `input`. |
| Groovy | Use it only to coordinate. Do the real work in `sh`, Maven or scripts. |
| Trigger | Prefer a webhook to polling. |
| Secrets | Use the credentials store, `withCredentials`, single quotes in `sh` and short-lived tokens. |
| Shared library | One place for common stages, pinned to a version. |
| Plugins | Keep few, keep them updated, and list them in code (`plugins.txt`). |
| JCasC | The controller's settings as code. |
| Bank | Approval by a group, an audit archive, a controlled library and isolated agents. |

## Interview questions {#questions}

### [basic] What is Jenkins and what is it used for? {#what-q}

Jenkins is an open-source automation server. It is mostly used for continuous integration and delivery.

When code changes, it builds, tests, scans, packages and deploys the software. It can also run jobs on a schedule.

You host it yourself, extend it with plugins, and define pipelines as code in a `Jenkinsfile`. It is common in large companies and banks, because it runs inside restricted networks and connects to many systems.

### [basic] What are the Jenkins controller and agents? {#controller-agent-q}

- The **controller** is the central server. It holds the UI, the settings, the job definitions, the build queue, the history and the security.
- **Agents** (nodes) are the machines, containers or pods that run the builds. Jobs pick them by label.
- An **executor** is one build slot on an agent.

The controller should not run builds itself, so give it zero executors. Then a heavy or untrusted build cannot harm it, and you scale by adding agents.

### [basic] What is a Jenkinsfile and why keep it in the repository? {#jenkinsfile-q}

A Jenkinsfile is a text file that defines the pipeline as code, in declarative or scripted Groovy.

Keeping it in the repository has these benefits:

- It is versioned with the code and reviewed in pull requests.
- Each branch can have its own version when needed.
- It is repeatable, and it survives if the Jenkins server is lost.

Jobs configured by hand in the UI cannot be reviewed or reproduced.

### [basic] What is the difference between declarative and scripted pipelines? {#declarative-q}

- **Declarative** starts with `pipeline { }`. It has a fixed structure (`agent`, `stages`, `steps`, `post`, `options`), which Jenkins checks before the run. It is simpler and safer, and it is the recommended default.
- **Scripted** starts with `node { }` and is free-form Groovy. It is more powerful, and it more easily turns into unreadable code.

A declarative pipeline can hold scripted code in a `script { }` block, when it needs a loop or complex logic.

### [basic] What are stages and steps? {#stages-q}

- A **stage** is a named part of the pipeline that runs in order, such as Build, Test or Deploy. The UI shows each stage as a column.
- **Steps** are the single actions inside a stage. Examples are running a shell command, publishing test results, archiving a file and asking for approval.

If a step fails, its stage fails. The later stages are then skipped, unless you configure it otherwise.

### [basic] What does the `post` section do? {#post-q}

It runs actions after a stage or the whole pipeline, depending on the result. The conditions are `always`, `success`, `failure`, `unstable`, `changed` and `cleanup`.

Teams use it to publish test reports, send notifications and clean the workspace, so these happen whatever the outcome.

### [intermediate] What is a multibranch pipeline? {#multibranch-q}

It is a job type that scans a repository. It creates a pipeline for every branch and pull request that has a `Jenkinsfile`, and removes it when the branch goes away.

- Each pipeline runs the Jenkinsfile of its own branch.
- The result goes back to the Git server as a status check. Branch protection can require a green check before a merge.
- Conditions such as `when { branch 'main' }` let pull requests build and test, while only main publishes and deploys.

### [intermediate] How do you handle credentials safely in Jenkins? {#credentials-q}

Store them in the Jenkins credentials store, scoped to a folder or a team. Refer to them by id with `withCredentials`. The Jenkinsfile then contains no secret, and the value exists as environment variables only inside the block.

Jenkins masks the values in the log, but masking is only a safety net. Also follow these rules:

- Use single quotes in `sh`, so Groovy does not fill in the secret.
- Never print the environment, and never pass secrets on a command line.
- Do not let pull requests from forks use them.
- Prefer short-lived tokens from Vault or a cloud role.

### [intermediate] What is a shared library and what are the risks? {#library-q}

A shared library is a Git repository of Groovy code, in `vars/` and `src/` folders. Jenkinsfiles load it with `@Library`. Common stages are written once, and every service calls them, so a fix reaches every pipeline.

The risk is the same fact: a bug breaks every pipeline at once. So:

- version it and pin `@v3`,
- test it and review its changes,
- keep it small,
- let a team override a step when it truly needs to.

### [intermediate] How do you scale Jenkins? {#scale-q}

Keep the controller light, with no builds, and scale by adding agents.

- The best agents are short-lived pods or containers, created for each build by the Kubernetes plugin. Capacity then follows demand, and every build is clean.
- Run independent stages in parallel, and cache dependencies.
- Use labels to send work to suitable agents.
- Remove old builds.
- If one controller becomes the bottleneck, split into several controllers by team. The open-source controller is a single instance.

### [intermediate] Why are plugins a risk, and how do you manage them? {#plugins-q}

Each plugin is code with its own bugs and vulnerabilities, and an update can break pipelines.

How to manage them:

- Install only what you need, and keep the list in code.
- Test upgrades on a staging controller.
- Apply security fixes quickly.
- Remove plugins you no longer use.
- Call the tool directly (`sh 'mvn verify'`) instead of using a plugin wrapper where that is simple. The build then behaves the same on a laptop.

### [intermediate] Why use webhooks instead of polling the repository? {#webhook-q}

With a webhook, the Git server tells Jenkins at once when something changes. Builds start in seconds, and Jenkins does no repeated checking.

Polling asks the repository on a timer. It delays builds, adds load to both systems, and makes many requests that find nothing. Use polling only when the Git server cannot reach Jenkins.

### [intermediate] How do you stop two deployments of the same service from running at once, or an old build from overwriting a newer one? {#concurrency-q}

Use two tools:

1. `options { disableConcurrentBuilds() }`, so a branch runs only one build at a time.
2. `milestone()` steps, or the `lock` step from the Lockable Resources plugin, around the deploy stage.

A milestone makes an older build stop if a newer build has already passed that point. So a slow earlier build can never deploy after a newer one.

### [deep] How would you design Jenkins for a bank with hundreds of services? {#design-q}

- **Controllers.** Run a few controllers, one per business area. Rebuild each from code: JCasC, a pinned `plugins.txt`, a persistent volume and backups. Give them zero executors, and use single sign-on with role-based access.
- **Agents.** Use short-lived Kubernetes pods made from approved images. Put build and deploy in separate network zones, and give production access only to the deploy stage.
- **Shared library.** Every service uses a protected, versioned library. It enforces the required stages: build, tests, scans, SBOM, signing and approval. Teams cannot skip them.
- **Secrets.** They come from a vault, as short-lived tokens.
- **Artifacts and approvals.** The artifact is built once and promoted. Approvals use a named group and are recorded with the build.
- **Audit.** Logs, reports and the artifact fingerprint are archived.
- **Monitoring.** The platform team watches queue time, agent health, disk space and the age of plugins.

### [deep] A pipeline that worked yesterday now fails with no code change. How do you investigate? {#debug-q}

Look at what changed apart from the code. Common suspects:

- the agent or its image, for example a new tool version,
- a plugin or Jenkins upgrade,
- a shared library version, if it is not pinned,
- a dependency version range, or a moving tag such as `latest`,
- an expired credential or certificate,
- a changed environment variable,
- a full disk,
- a flaky test or an outside service.

Then work through it:

1. Read the first failure in the log.
2. Rebuild on a clean agent, to separate leftover state from code.
3. Run the failing command locally, in the same container image.
4. Fix the cause. Pin versions, make the build hermetic (it depends only on what it declares), and add monitoring.

### [deep] What does it mean that Jenkins pipeline code is CPS-transformed, and how does that influence how you write it? {#cps-q}

It means the pipeline's Groovy runs through the Continuation-Passing Style (CPS) engine. This engine makes the pipeline durable. Jenkins can save its state, and the build resumes after a controller restart.

The price:

- The code runs slowly, and in a sandbox.
- Some Groovy and Java features, and many objects that cannot be serialised, do not work.
- Long calculations load the controller.

So keep the Groovy to coordination only. Put the real work in `sh` steps, Maven or scripts on the agent. Use `@NonCPS` only for small helper methods with no side effects.

### [deep] How do you secure the pipeline against a malicious pull request? {#secure-q}

A pull request can change the Jenkinsfile, so whatever it runs is untrusted code. Protect the pipeline like this:

- Give pull request builds no production credentials and no deploy stages. Use `when { changeRequest() }` to limit them to build and test.
- Run them on isolated, short-lived agents that hold no secrets.
- Require an approval before building pull requests from forks or new contributors.
- Load the Jenkinsfile from a trusted revision where that is possible.
- Keep the Groovy sandbox and script approval turned on.
- Use shared-library steps owned by the platform team for anything sensitive.

### [coding] Write a declarative Jenkinsfile that builds a Maven project in a container, runs tests in parallel with a scan, and publishes the image only from main. {#coding-pipeline}

```groovy
pipeline {
    agent {
        docker { image 'maven:3.9-eclipse-temurin-21'; args '-v $HOME/.m2:/root/.m2' }
    }
    options { timeout(time: 25, unit: 'MINUTES'); disableConcurrentBuilds() }

    stages {
        stage('Build') {
            steps { sh 'mvn -B -DskipTests package' }
        }
        stage('Verify') {
            parallel {
                stage('Unit tests') {
                    steps { sh 'mvn -B test' }
                    post { always { junit 'target/surefire-reports/*.xml' } }
                }
                stage('Dependency scan') {
                    steps { sh 'mvn -B org.owasp:dependency-check-maven:check' }
                }
            }
        }
        stage('Publish image') {
            when { branch 'main' }
            steps {
                withCredentials([usernamePassword(credentialsId: 'registry-creds',
                        usernameVariable: 'REG_USER', passwordVariable: 'REG_PASS')]) {
                    sh '''
                      echo "$REG_PASS" | docker login registry.example.com -u "$REG_USER" --password-stdin
                      docker build -t registry.example.com/payments:"$GIT_COMMIT" .
                      docker push registry.example.com/payments:"$GIT_COMMIT"
                    '''
                }
            }
        }
    }
    post { cleanup { cleanWs() } }
}
```

How it works:

- The Docker agent gives every build the same JDK and Maven. The local Maven repository is mounted as a cache.
- The tests and the scan do not depend on each other, so they run in parallel.
- `when { branch 'main' }` stops pull requests from publishing.
- The password exists only inside `withCredentials`. It goes in through standard input, in a **single-quoted** shell block. So Groovy does not fill it in, and it does not show in the process list.
- The image is tagged with the commit hash, not `latest`.
- A timeout and `cleanWs` keep the agent healthy.

### [coding] Write a small shared library step `deployTo(env, image)` that asks for approval for production only, and use it from a Jenkinsfile. {#coding-library}

```groovy
// vars/deployTo.groovy
def call(String environment, String image) {
    if (environment == 'production') {
        timeout(time: 30, unit: 'MINUTES') {
            input message: "Deploy ${image} to production?",
                  ok: 'Deploy', submitter: 'release-managers'
        }
    }
    milestone()                                   // an older build cannot pass after a newer one
    lock(resource: "deploy-${environment}") {     // one deployment per environment at a time
        sh "./deploy.sh '${environment}' '${image}'"
    }
    echo "Deployed ${image} to ${environment}"
}
```

```groovy
// Jenkinsfile
@Library('company-pipeline@v3') _
pipeline {
    agent any
    stages {
        stage('Deploy test')       { steps { deployTo('test', env.IMAGE) } }
        stage('Deploy production') {
            when { branch 'main' }
            steps { deployTo('production', env.IMAGE) }
        }
    }
}
```

How it works:

- The step hides the policy. Every service gets the same rule: production needs an approval by the release managers.
- The timeout means a forgotten approval does not hold an executor forever.
- `milestone` and `lock` prevent deployments that overlap or run out of order.
- The library version is pinned.
- Jenkins records the approver in the build, which is the audit evidence.

### [coding] Write a Jenkinsfile that runs the build on a Kubernetes pod agent with a Maven and a Docker-free image builder container. {#coding-kubernetes}

```groovy
pipeline {
    agent {
        kubernetes {
            yaml '''
apiVersion: v1
kind: Pod
spec:
  containers:
    - name: maven
      image: maven:3.9-eclipse-temurin-21
      command: ["sleep"]
      args: ["infinity"]
      resources:
        requests: { cpu: "1", memory: 2Gi }
        limits:   { memory: 3Gi }
    - name: kaniko
      image: gcr.io/kaniko-project/executor:debug
      command: ["sleep"]
      args: ["infinity"]
'''
        }
    }
    stages {
        stage('Build') {
            steps { container('maven') { sh 'mvn -B clean package' } }
        }
        stage('Image') {
            when { branch 'main' }
            steps {
                container('kaniko') {
                    sh '/kaniko/executor --context "$WORKSPACE" --dockerfile Dockerfile --destination registry.example.com/payments:"$GIT_COMMIT"'
                }
            }
        }
    }
}
```

How it works:

- The controller creates one pod for the build, with two containers that share the workspace. `container('name')` runs a step in the chosen container.
- The pod is deleted at the end. There is no agent to maintain, and every build is clean.
- Resource requests and limits stop one build from starving the cluster.
- Kaniko builds the image without a Docker daemon, so the pod needs no privileged access.

The registry credentials would be mounted from a Kubernetes secret, or added by the pipeline.
