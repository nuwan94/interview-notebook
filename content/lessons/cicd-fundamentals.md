---
title: CI/CD fundamentals — pipelines, quality gates, branching and delivery
nav: CI/CD fundamentals
slug: cicd-fundamentals
summary: What continuous integration, continuous delivery and continuous deployment mean and how they differ, the stages of a pipeline from commit to production, build once and promote the same artifact, quality gates, trunk-based development against long-lived branches and feature flags, pipelines as code with GitHub Actions and Jenkins, secrets, rollback, the DORA metrics, and how a bank adds approvals and audit evidence, with examples and interview questions.
tags: [CI/CD, Pipeline, Git, Jenkins, GitHub Actions, DevOps, Delivery]
order: 49
topic: CI/CD / Basics
updated: 2026-11-24
subnav: true
---

Before CI/CD, a release was a big event. Weeks of work were merged at the end. A long test phase followed, then a weekend deployment with a checklist, and a lot of fear.

**Continuous integration and delivery** replace that with a small, automatic path from a commit to production. The path is the same every time, so releasing becomes boring.

Interviews ask questions such as these:

- What do CI and CD mean?
- How is continuous delivery different from continuous deployment?
- What are the stages of a pipeline, and why do you build the artifact once?
- What is trunk-based development?
- How do you stop a bad change, and how do you roll back?
- How does a regulated bank still release often?

The animation has four scenes: the pipeline from commit to production, the three levels of automation, branching, and quality gates.

```demo
name: cicd-walk
```

> **One sentence to remember:** *Merge small changes often, let the pipeline test each one, and promote the same artifact to production.*

## CI, continuous delivery and continuous deployment {#definitions}

The three terms describe how far the automation goes.

| Term | What it means | Who presses the button for production? |
| --- | --- | --- |
| **Continuous integration (CI)** | Developers merge into the shared main branch **often**, at least once a day. Every merge is built and tested automatically, so integration problems show up within minutes. | Nobody. This stage does not deploy. |
| **Continuous delivery (CD)** | Every change that passes the pipeline is a **release candidate**. It *could* go live at any moment, through an automated path. | **A person** decides when, through an approval or a release window. |
| **Continuous deployment** | Every change that passes the pipeline **goes live automatically**. | **Nobody.** |

So "CD" can mean two different things, and interviewers like to check that you know this.

Most banks practise **continuous delivery**. The pipeline is fully automatic up to a final approval, because the bank requires a change approval and a controlled release time.

**Deploying** is not the same as **releasing**. Deploying puts the code on the servers. Releasing makes a feature visible to users. With a [feature flag](lesson:cicd-fundamentals#branching) you can deploy every day and release when the business is ready.

## The stages of a pipeline {#stages}

A **pipeline** is the automated series of steps that every change goes through. Here is a typical one for a Spring Boot service.

| Stage | What happens | The pipeline fails when |
| --- | --- | --- |
| **Trigger** | A push, a pull request, a schedule or a tag starts the pipeline. | This stage does not fail. |
| **Build** | The pipeline checks out the code, compiles it and fetches the libraries with [Maven](lesson:maven) or [Gradle](lesson:gradle). | The code does not compile. |
| **Unit tests** | Fast tests of plain classes run (see [testing](lesson:spring-testing)). | Any test fails. |
| **Static analysis** | Tools such as SonarQube, Checkstyle and SpotBugs look for bugs, code smells, duplicated code and low coverage. | The quality gate is red. |
| **Security scans** | A dependency scan looks for known vulnerabilities (CVEs), a secret scan looks for passwords in the code, and later an image scan checks the container image. | A critical vulnerability or a leaked secret is found. |
| **Package** | The pipeline builds the **artifact**: a JAR and a container image (see [Docker](lesson:docker)), tagged with the version. | The image cannot be built. |
| **Publish** | The artifact is pushed to a **repository** (Nexus, Artifactory) or an image registry. | This stage does not fail. |
| **Deploy to test** | That artifact is deployed to a test environment, for example on [Kubernetes](lesson:kubernetes). | The deployment does not become healthy. |
| **Integration and end-to-end tests** | Slower tests run against the running application and its real dependencies. | A test fails. |
| **Approval** | A person or a rule decides whether to go on (continuous delivery). | The change is rejected. |
| **Deploy to production** | The same artifact is deployed, with the production configuration. | The rollout does not become healthy. |
| **Verify** | A smoke test and health checks run, then the team watches the [metrics](lesson:spring-observability). | The checks fail, so the team rolls back. |

Two rules decide the order:

1. Put the **fastest checks first**, so a developer learns about a problem in minutes. This is called *fail fast*.
2. Run steps that do not depend on each other **in parallel**.

A good target is feedback from the main pipeline in **under ten minutes**. Slower checks can run after the merge.

## Continuous integration in practice {#ci}

CI is a **practice** first and a tool second. A server that builds the code does not make a team do CI. These are the habits:

- **Commit small changes often** to the main branch, or merge short branches within a day.
- **Keep the build green.** A broken main branch is the team's first priority. The quickest fix is often to **revert** the change.
- **Make the build test itself.** A build that only compiles proves little. The tests give you the confidence to release.
- **Keep the build fast.** A slow pipeline makes people collect many changes into one, which is the opposite of CI.
- **Let everyone see the result.** Failures are visible and reach the author at once.
- **Fix flaky tests or remove them.** A flaky test sometimes fails for no reason. It teaches the team to ignore red builds.

## Branching: trunk-based, GitHub flow and Gitflow {#branching}

How you branch decides how painful integration is. The third scene shows this.

| Model | How it works | Good for | Watch out for |
| --- | --- | --- | --- |
| **Trunk-based development** | Everyone works on `main`, or on branches that live **a few hours to a day**. Unfinished work is hidden with **feature flags**. | CI, continuous delivery and teams that release often. | It needs good tests and discipline. |
| **GitHub flow** | `main` can always be deployed. Each change is a short branch and a **pull request** with a review and checks. | Most teams and services. | Branches can quietly grow old. |
| **Gitflow** | There is a long-lived `develop` branch, plus `release/*` and `hotfix/*` branches. | Products with planned versions and several supported releases. | It leads to big merges, late integration and slow delivery. |

A **long-lived feature branch** delays integration. The longer it lives, the larger and riskier the final merge. The team cannot tell whether the pieces work together until the end.

A **feature flag** is a configuration switch that turns a piece of code on or off. With a flag you can merge and deploy unfinished code that is turned off. Later you turn it on for a few users, then for everyone. If it misbehaves, you turn it off again, with no new deployment. Remove the flag when the feature is done, or old flags pile up as clutter.

A **pull request** adds a human check before the merge. A reviewer other than the author reads the change, while the pipeline runs the same checks that main will run. Keep pull requests small. A review of 100 lines is a real review, and a review of 2,000 lines is not.

## Artifacts, versions and environments {#artifacts}

The most important rule of delivery is this: **build once, and promote the same artifact.**

- **Build one time.** The pipeline builds the artifact (a JAR inside an image) once. It gives it a unique version that never changes, for example `payments:1.4.2` or the commit hash. It stores the artifact in a repository, then **promotes that exact artifact** to test, UAT and production. If you rebuild for each environment, production runs something that was never tested.
- **Never deploy `latest`.** The `latest` tag moves to each new build. You cannot tell what is running, or what to roll back to. Use a version or an image digest (a hash that names one exact image).
- **Keep configuration out of the artifact.** The same image runs everywhere. Settings that differ per environment, such as URLs, credentials and feature flags, come from the environment. They arrive through environment variables, a config server, or ConfigMaps and Secrets. This is factor III of the twelve-factor app.
- **Make environments alike.** Dev, test, UAT (or staging) and production should be as similar as possible and created from code. Then a bug found in test is not "an environment difference".
- **Use immutable infrastructure.** Replace servers and containers with new ones instead of fixing them by hand.
- **Treat database changes as part of the pipeline.** Use a migration tool such as Flyway or Liquibase, and keep the migrations in version control. Make each migration **backward compatible**, so the old version that is still running during the rollout keeps working.

## Quality gates {#gates}

A **quality gate** is an automatic rule that decides whether a change may go on. The fourth scene shows gates in a row. Examples:

- All unit and integration tests pass.
- **Coverage** of new code reaches a set level. Coverage is a useful signal, not a goal in itself, because tests must also check something.
- **Static analysis** finds no new bugs, vulnerabilities or serious code smells. SonarQube's gate checks only the *new code*, so old problems do not block everyone.
- A **dependency scan** finds no library with a critical known vulnerability. This is also called software composition analysis. Tools include OWASP Dependency-Check, Snyk, Trivy and Dependabot.
- A **secret scan** finds no passwords or keys in the code.
- An **image scan** passes, and the base image is on the allowed list.
- A **license check** passes. In regulated teams, a signed-off change record exists.

A gate is only worth having if a failure **blocks** the pipeline. A report that nobody has to act on is just noise.

## A pipeline as code {#as-code}

The pipeline definition lives **in the repository**, next to the code. This is called *pipeline as code*. The pipeline is then versioned, reviewed and repeatable.

Every tool uses the same idea with a different file:

- GitHub Actions uses `.github/workflows/*.yml`.
- GitLab CI uses `.gitlab-ci.yml`.
- Jenkins uses a `Jenkinsfile`.
- Azure DevOps uses `azure-pipelines.yml`.
- Tekton uses Kubernetes resources.

```yaml
# .github/workflows/ci.yml
name: ci
on:
  push:
    branches: [main]
  pull_request:

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '21'
          cache: maven                       # reuse downloaded dependencies between runs
      - name: Build and test
        run: mvn -B verify                   # compile, unit and integration tests, package
      - uses: actions/upload-artifact@v4
        with:
          name: payments-jar
          path: target/*.jar
```

These habits make a pipeline trustworthy:

- Pin the versions of tools and actions.
- **Cache** the dependencies.
- Run steps in **parallel**.
- Keep secrets in the tool's secret store, and **never print them** in logs.
- Use short-lived credentials instead of stored passwords where the platform allows it.
- Keep the pipeline itself under code review. Anyone who can change the pipeline can run code with its permissions.

## Rollback and recovery {#rollback}

Every release needs a way back, and you decide it **before** the release.

- **Roll back** by deploying the previous artifact again. This is quick and safe, unless the change is tied to a database change that cannot be undone.
- **Roll forward** with a quick fix when going back is not possible, for example when data has already been migrated.
- **Switch a feature flag off.** This turns the feature off without deploying anything.
- **Roll back automatically.** Health checks and metrics after a rollout can trigger it. The deployment strategies lessons cover this.
- **Keep changes small.** A small change is easy to understand, to test and to undo.

## Measuring delivery: DORA metrics {#metrics}

The DORA research (the *Accelerate* book and the yearly State of DevOps reports) found four measures that predict how well a team delivers software.

| Metric | Question it answers |
| --- | --- |
| **Deployment frequency** | How often do we release to production? |
| **Lead time for changes** | How long does a commit take to run in production? |
| **Change failure rate** | What share of releases cause a failure or need a fix? |
| **Time to restore** (also called failed deployment recovery time) | How long do we need to recover after a failed release or an incident? |

The first two measure **speed**, and the last two measure **stability**.

The key finding: the best teams are good at both at the same time. Small, frequent, automated releases are *safer*. Newer DORA reports also look at rework.

Use the numbers to find the slowest part of your process. Never use them as a target to rank people.

## Common problems {#problems}

- **Slow pipelines** take 30 minutes or more. Fix them by running steps in parallel, caching, splitting fast and slow tests, and removing pointless steps.
- **Flaky tests** fail at random. Put them in quarantine and fix them. Do not just re-run the build until it is green.
- **"Works on my machine"** happens when builds run in different places. Run the build in a clean, defined environment, such as a container, and use the same one locally and in CI.
- **Manual steps** inside the process cannot be repeated reliably. Examples are a server edited by hand or a file copied by hand.
- **Secrets** end up in the repository or in build logs.
- **A pipeline is ignored.** Red builds stay red, and everyone can bypass the gates.
- **Environments drift apart.** Test and production differ, so test results mean little.

## CI/CD in a bank {#bank}

A regulated bank has extra rules. A good pipeline can *meet* these rules instead of fighting them.

- **Change management and approvals.** The approval stage is real. It needs a change record, a release window and a sign-off by someone with the right role.
- **Segregation of duties.** This is also called the four-eyes principle. The author of a change must not be the only approver. Only selected people can change the pipeline or deploy to production. Branch protection and required reviewers enforce this.
- **Audit trail and evidence.** The pipeline keeps the build logs, test reports, scan results, who approved what, and which exact artifact reached production. An auditor can see the whole chain without screenshots.
- **Controlled production access.** Production deployments run from the pipeline, with a dedicated identity that has only the permissions it needs. They never run from a developer's laptop.
- **Security by default.** Dependency scans, image scans, secret scans and signed artifacts are gates, because a bank cannot accept known critical vulnerabilities.

The usual result is **continuous delivery with an approval gate**. The automated path is the *same* for every change, and releases are frequent but controlled.

Try it in the lab: [A pipeline from commit to production](lab:cicd-pipeline-stages).

## Cheat sheet {#cheatsheet}

| Need | Rule |
| --- | --- |
| CI | Merge small changes often. Every merge is built and tested automatically. |
| Continuous delivery | Main is always ready to release, and a **person** decides when. |
| Continuous deployment | Every change that passes goes live **automatically**. |
| One artifact | Build once, version it, and promote the same one everywhere. |
| Image tags | Use a version or a digest, never `latest`. |
| Configuration | Keep it outside the artifact, one set per environment. |
| Fast feedback | Run cheap checks first and in parallel, in under about 10 minutes. |
| Branching | Use short branches or trunk-based development, with feature flags for unfinished work. |
| Quality gate | Tests, static analysis, dependency scans and secret scans, and a failure blocks. |
| Pipeline as code | Keep the `Jenkinsfile`, `.github/workflows` or `.gitlab-ci.yml` in the repository. |
| Rollback | Deploy the previous artifact again, or switch a feature flag off. |
| DORA | Deployment frequency, lead time, change failure rate and time to restore. |
| Bank | Approvals, four-eyes, audit evidence and controlled production access. |

## Interview questions {#questions}

### [basic] What is continuous integration? {#ci-q}

It is the practice of merging every developer's changes into a shared main branch often, at least once a day. An automatic build and test run checks each merge.

The goal is to find integration problems within minutes, not at the end of a long branch.

The tool (Jenkins, GitHub Actions, GitLab CI) only supports the practice. CI also needs:

- small commits,
- a fast build that tests itself,
- a team that fixes a broken main branch at once.

### [basic] What is the difference between continuous delivery and continuous deployment? {#cd-q}

The difference is the last step. Both add an automated path to production on top of CI.

- In **continuous delivery**, every change that passes the pipeline is ready to release. A **person** decides when to press the button.
- In **continuous deployment**, there is **no human step**. Every change that passes goes live automatically.

Continuous deployment needs excellent automated tests, monitoring and fast rollback. Banks usually practise continuous delivery, because they require change approval and release windows.

### [basic] What are the typical stages of a pipeline? {#stages-q}

In order:

1. A commit triggers the pipeline.
2. Build.
3. Unit tests.
4. Static analysis and security scans (the quality gates).
5. Package an artifact, such as a JAR and an image.
6. Publish it to a repository or registry.
7. Deploy to a test environment.
8. Run integration and end-to-end tests.
9. Get an approval.
10. Deploy the **same** artifact to production.
11. Verify with a smoke test and monitoring, with a rollback path ready.

Cheap, fast stages come first, so failures are found early.

### [basic] What is an artifact, and why build it once? {#artifact-q}

An artifact is what a build produces and what you deploy: a JAR, a container image or a package.

You build it **once**, give it a version that never changes, store it in a repository and then **promote** it through the environments.

Rebuilding for each environment is risky. A rebuild can pick up different libraries or a different build environment, so production might run a binary that was never tested. Settings that differ per environment are added at deploy time, not built in.

### [basic] What is a quality gate? {#gate-q}

It is an automatic rule at a point in the pipeline that decides whether a change may continue. Typical rules:

- The tests pass.
- Coverage of new code is above a threshold.
- Static analysis finds no new serious issues.
- No library has a critical vulnerability.
- No secrets are in the code.

A failed gate **stops** the pipeline, so the problem is fixed before it reaches production. A gate that blocks nothing is just a report.

### [basic] What does "pipeline as code" mean and why is it useful? {#as-code-q}

It means the pipeline definition is a file in the repository, such as a `Jenkinsfile`, `.github/workflows/ci.yml` or `.gitlab-ci.yml`. It is not a set of settings clicked together in a UI.

Why it helps:

- It is versioned with the code and reviewed in pull requests.
- It is repeatable, easy to copy to a new service and easy to roll back.
- A branch can change its own build.

It also turns the pipeline into something to review and protect, because it can run code with credentials.

### [intermediate] Compare trunk-based development, GitHub flow and Gitflow. {#branching-q}

- **Trunk-based development:** everyone merges into `main` at least daily. Branches live for hours, and feature flags hide unfinished work. It fits CI and continuous delivery best.
- **GitHub flow:** `main` can always be deployed. Every change is a short branch with a pull request.
- **Gitflow:** there are long-lived `develop`, `release` and `hotfix` branches. It suits versioned products with several supported releases, but it delays integration and creates large merges.

For a service that is deployed all the time, trunk-based development or GitHub flow is the better choice.

### [intermediate] Why are long-lived branches a problem for CI? {#long-branch-q}

Because the branch drifts further from main every day.

1. Merging it means resolving many conflicts.
2. Nobody tests the combined changes until the end, so the risk is high and found late.
3. A review of a huge change is shallow.

CI does the opposite. You merge small pieces often, so each merge is cheap, and a failure points at a small change. Use feature flags to merge unfinished work safely.

### [intermediate] What is a feature flag, and how does it relate to CI/CD? {#flag-q}

A feature flag is a configuration switch that turns parts of the code on or off while the program runs.

It separates **deploy** from **release**. You can merge risky or unfinished code and deploy it to production with the flag off. Then you turn it on for a small group, widen it step by step, and switch it off at once if something goes wrong. None of this needs a new deployment.

The costs: there are extra code paths to test, and the team must remove each flag once the feature is fully released.

### [intermediate] What does "fail fast" mean in a pipeline, and how do you achieve a fast pipeline? {#fail-fast-q}

It means the pipeline reports a problem as early and as cheaply as possible, so the author gets feedback in minutes.

How to get there:

- Order the stages from fastest to slowest. Compile and unit tests come before integration tests.
- Stop at the first failure.
- Run independent jobs in parallel.
- Cache dependencies and image build layers.
- Run only what a change affects, when the tool allows it.
- Keep slow end-to-end tests off the merge path, or limit them to a few critical user journeys.

A common target is feedback from the main pipeline in under ten minutes.

### [intermediate] How do you deal with flaky tests? {#flaky-q}

A flaky test passes and fails without any code change. The usual causes are timing, shared state, test order, real clocks, network calls or outside services. It destroys trust, because people stop believing red builds.

What to do:

1. Find the cause and fix it. Replace sleeps with proper waiting, isolate test data, fix the clock, and use Testcontainers instead of shared services.
2. **Quarantine** the test, so it does not block the pipeline while you fix it.
3. Track how often each test is flaky.
4. Do not simply re-run until green.
5. If a test cannot be made reliable, delete it and cover the behaviour another way.

### [intermediate] Why should you not deploy the `latest` tag, and how should artifacts be versioned? {#latest-q}

Because `latest` moves to each new build. You cannot say which build is running, you cannot repeat a deployment, and a rollback has nothing to go back to.

Tag each artifact with a name that never changes, and deploy exactly that. Options are:

- a semantic version, such as `1.4.2`,
- the commit hash,
- a build number,
- the image digest.

Teams often use both a readable version and the commit hash, so any running instance can be traced back to its source.

### [intermediate] How do you handle configuration and secrets across environments? {#config-q}

The artifact stays the same in every environment. Everything that differs, such as URLs, limits and credentials, comes from the environment. It arrives through environment variables, a config server, or Kubernetes ConfigMaps and Secrets.

Secrets need extra care:

- Never put them in the repository, in the image or in logs.
- Keep them in a secret store, such as Vault or the platform's secret manager, and inject them at run time.
- Give each secret the smallest scope it needs, and rotate it.
- Prefer short-lived credentials, for example OIDC federation, over long-lived keys in the pipeline.

### [intermediate] Rollback or roll forward? {#rollback-q}

Roll back by default. Rolling back means deploying the previous artifact again, which is fast and predictable.

It is not always possible. A release may have run a database migration that cannot be undone, or sent messages in a new format. The old version may then fail with the new data. In that case you roll forward with a quick fix.

That is why migrations are made backward compatible, why releases are small, and why feature flags help. Switching a flag off is a rollback without a deployment.

### [intermediate] What are the DORA metrics and what do they tell you? {#dora-q}

They are four measures from the DORA research:

1. **Deployment frequency.**
2. **Lead time for changes**, from commit to production.
3. **Change failure rate.**
4. **Time to restore service**, the recovery time after a failed change.

The first two show speed, and the last two show stability. The research found that the best teams are strong in both, because small, frequent, automated changes are safer.

The numbers help you find bottlenecks. A long lead time often points to slow reviews, slow pipelines or manual approvals. Do not use them to compare or rank people.

### [intermediate] Where do different kinds of tests belong in a pipeline? {#tests-q}

Follow the test pyramid: many fast tests at the bottom, few slow ones at the top.

1. Many fast **unit tests** run first, on every commit.
2. Fewer **integration tests** run next, for example a database or broker through Testcontainers, or a Spring slice test.
3. A small number of **end-to-end and contract tests** run against a deployed test environment.
4. A **smoke test** runs after each deployment.
5. Performance and security tests may run on a schedule or before a release.

Each level catches different problems. The slower and more fragile a test is, the fewer of them you keep. See [testing](lesson:spring-testing).

### [deep] How would you design a pipeline for a payment service in a regulated bank? {#design-q}

Put the pipeline as code in the repository, and trigger it on every pull request and every merge. Then:

1. Build and run unit tests in a clean container.
2. Run static analysis, dependency scans, secret scans and image scans as blocking gates.
3. Build **one** versioned image, sign it and push it to an internal registry.
4. Deploy it to test, with configuration from the environment. Run integration, contract and end-to-end tests.
5. Require a change record and an approval by someone other than the author (four-eyes).
6. Let the pipeline deploy the **same** image to production, using an identity with only the permissions it needs.
7. Run migrations with Flyway or Liquibase in a backward-compatible way.
8. Verify with a smoke test and metrics, and keep an automatic or one-step rollback.

Keep the logs, test reports, scan results and approvals as audit evidence. Measure the DORA metrics, and alert when the pipeline itself is unhealthy.

### [deep] How do you apply segregation of duties without making delivery slow? {#sod-q}

Move the control from people and tickets into the **pipeline**.

- Branch protection and required reviewers make sure someone other than the author approves each change.
- The pipeline, and only the pipeline, holds the production credentials. Nobody deploys from a laptop.
- The pipeline records each approval automatically, together with the exact artifact and the test and scan evidence. An auditor needs no manual proof.
- Low-risk changes follow a pre-approved automated path. High-risk changes need an extra approver.

This is stronger control than manual steps, and it is faster, because the evidence comes out of the process for free.

### [deep] What is supply chain security in a pipeline, and what can you do about it? {#supply-chain-q}

The pipeline builds software from your own code and from many things you did not write: libraries, plugins, build tools, base images and CI actions. An attacker who breaks into any of them can reach production. That chain of outside parts is the software supply chain.

Counter-measures:

- Pin the versions of libraries, plugins and actions, and check their checksums or hashes.
- Scan for known vulnerabilities.
- Use an internal repository as a proxy, and an approved list of base images.
- Produce a **software bill of materials (SBOM)**, a list of every part inside the artifact.
- **Sign** artifacts, and check the signatures at deployment.
- Build in clean runners that are thrown away after each build.
- Give the pipeline credentials with the least privilege.
- Protect the pipeline definition with review.

### [deep] How do you handle database changes in continuous delivery? {#db-q}

Keep schema changes in version control, and apply them with a migration tool such as Flyway or Liquibase as a pipeline step.

During a rolling deployment, the old and the new versions of the application run together against the same database. So each migration must be **backward compatible**.

Use the *expand and contract* pattern:

1. Add the new column or table (expand).
2. Deploy code that writes and reads both.
3. Migrate the data.
4. Deploy code that uses only the new structure.
5. Only later, drop the old structure (contract).

Do not ship a destructive change in the same release as the code that stops using the old structure. Test the migration on a copy of data that looks like production.

### [coding] Write a GitHub Actions workflow that builds and tests a Maven project on every pull request, and publishes an image from `main`. {#coding-workflow}

```yaml
name: payments-ci
on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read
  packages: write

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '21'
          cache: maven
      - name: Build and test
        run: mvn -B verify

  publish:
    needs: build                                    # runs only if the build and tests passed
    if: github.ref == 'refs/heads/main'             # never from a pull request
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/build-push-action@v6
        with:
          context: .
          push: true
          tags: ghcr.io/example-bank/payments:${{ github.sha }}     # an immutable tag, not "latest"
```

How it works:

- Pull requests only build and test, so untrusted code never gets the registry credentials.
- `needs` makes publishing wait for a green build.
- The token is a short-lived secret, and the permissions are the minimum needed.
- The image is tagged with the commit hash. Any running container can be traced to its source and rolled back to a known build.
- `cache: maven` speeds up later runs.

A real pipeline would also include scans, and a deployment job with an approval (an `environment` with required reviewers).

### [coding] Write a declarative Jenkins pipeline with parallel tests and a manual approval before production. {#coding-jenkinsfile}

```groovy
pipeline {
    agent any
    options { timeout(time: 30, unit: 'MINUTES') }

    stages {
        stage('Build') {
            steps { sh 'mvn -B -DskipTests package' }
        }
        stage('Test') {
            parallel {
                stage('Unit tests')        { steps { sh 'mvn -B test' } }
                stage('Static analysis')   { steps { sh 'mvn -B sonar:sonar' } }
                stage('Dependency scan')   { steps { sh 'mvn -B org.owasp:dependency-check-maven:check' } }
            }
        }
        stage('Deploy to test') {
            steps { sh './deploy.sh test "${BUILD_NUMBER}"' }
        }
        stage('Approval') {
            steps {
                input message: 'Deploy build ${BUILD_NUMBER} to production?',
                      ok: 'Deploy', submitter: 'release-managers'
            }
        }
        stage('Deploy to production') {
            steps { sh './deploy.sh production "${BUILD_NUMBER}"' }
        }
    }

    post {
        always  { junit '**/target/surefire-reports/*.xml' }
        failure { echo 'Build failed: notify the team' }
    }
}
```

How it works:

- The three checks do not depend on each other, so they run in parallel and shorten the pipeline.
- `input` pauses until a person from the named group approves. This is the continuous-delivery approval gate, and the build records it.
- `submitter` limits who may approve.
- The same build number names the artifact that goes to both environments.
- The timeout stops a pipeline that hangs.
- `post` always publishes the test report.

A real script would add credentials with `withCredentials`. The deploy script would be idempotent, which means running it twice gives the same result as running it once.

### [coding] Write a smoke-test script that a pipeline runs after a deployment and that fails if the service does not become healthy. {#coding-smoke}

```bash
#!/usr/bin/env bash
set -euo pipefail

URL="${1:?usage: smoke.sh <base-url> <expected-version>}"
EXPECTED="${2:?missing expected version}"

for attempt in $(seq 1 30); do
  if body=$(curl --fail --silent --max-time 3 "$URL/actuator/health"); then
    if echo "$body" | grep -q '"status":"UP"'; then
      running=$(curl --fail --silent --max-time 3 "$URL/actuator/info" | sed -n 's/.*"version":"\([^"]*\)".*/\1/p')
      if [ "$running" = "$EXPECTED" ]; then
        echo "OK: version $running is healthy"
        exit 0
      fi
      echo "Healthy, but running $running instead of $EXPECTED (old pods still serving?)"
    fi
  fi
  echo "Attempt $attempt not ready, waiting"
  sleep 5
done

echo "FAILED: $EXPECTED did not become healthy in time" >&2
exit 1
```

How it works:

- The script retries for a few minutes, because a new version needs time to start and pass its readiness probe.
- `--fail` turns an HTTP error into a non-zero exit code.
- `set -euo pipefail` stops the script on any error.
- It checks the **version** as well as the health. This proves that the new release is serving traffic, not the old one.
- A non-zero exit fails the pipeline stage, and that can trigger the rollback step.

A fuller smoke test would also make one harmless business call, such as reading a test account.
