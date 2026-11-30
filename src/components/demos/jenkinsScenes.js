// Frame data for the Jenkins walk-through. The pipeline run is drawn by CicdRunStage (stages as columns, jobs
// inside, a post row below); the architecture, multibranch jobs and credentials by CtStage as a grid of cards.

import { CicdRunStage } from './CicdRunStage.jsx';
import { CtStage } from './CtStage.jsx';

const J = (id, name, sub, state) => ({ id, name, sub, state });

export const JENKINS_SCENES = [
  {
    id: 'architecture',
    label: 'Architecture',
    title: 'Controller and agents',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'git push → webhook',
        result: { text: 'the controller queues the build', tone: 'ok' },
        note: 'A push reaches the Git server, which calls a webhook on the Jenkins controller. The controller finds the job that belongs to the repository and puts a build in its queue. The controller coordinates the work. It does not run the builds itself.',
        regions: [],
        cards: [
          { id: 'g', c: 0, r: 0, kind: 'box', title: 'Git server', sub: ['push event'], tone: 'none' },
          { id: 'c', c: 1, r: 0, kind: 'box', title: 'Controller', sub: ['jobs, UI,', 'configuration'], tone: 'new' },
          { id: 'q', c: 2, r: 0, kind: 'box', title: 'Build queue', sub: ['waits for a', 'free executor'], tone: 'warn' },
        ],
        links: [
          { from: 'g', to: 'c', label: 'webhook', tone: 'ok' },
          { from: 'c', to: 'q', label: 'enqueues', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'agent { label "maven && linux" }',
        result: { text: 'heavy work stays off the controller', tone: 'ok' },
        note: 'The controller matches the labels that the job asks for, such as maven and linux, to an agent with a free executor. The agent gets a clean workspace, checks the code out and runs the steps. The heavy work stays off the controller.',
        regions: [],
        cards: [
          { id: 'c', c: 0, r: 0, kind: 'box', title: 'Controller', sub: ['picks an agent', 'by label'], tone: 'new' },
          { id: 'a', c: 1, r: 0, kind: 'box', title: 'Agent', sub: ['maven, linux'], tone: 'ok' },
          { id: 'w', c: 2, r: 0, kind: 'vol', title: 'Workspace', sub: ['checked-out', 'code'], tone: 'ok' },
        ],
        links: [
          { from: 'c', to: 'a', label: 'sends steps', tone: 'ok' },
          { from: 'a', to: 'w', label: 'builds in', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'agent { kubernetes { … } }',
        result: { text: 'a clean pod for every build', tone: 'ok' },
        note: 'Many teams run agents as short-lived pods on Kubernetes. For each build, the controller asks the cluster for a pod. The build runs in it, and the pod is deleted afterwards. Every build starts clean, and the capacity grows and shrinks with demand.',
        regions: [{ id: 'k', title: 'Kubernetes cluster', c: 1, r: 0, cw: 2, rh: 1 }],
        cards: [
          { id: 'c', c: 0, r: 0, kind: 'box', title: 'Controller', sub: ['pod template', 'per build'], tone: 'new' },
          { id: 'api', c: 1, r: 0, kind: 'box', title: 'Cluster', sub: ['creates and', 'deletes pods'], tone: 'none' },
          { id: 'p', c: 2, r: 0, kind: 'box', title: 'Agent pod', sub: ['lives for', 'one build'], tone: 'ok' },
        ],
        links: [
          { from: 'c', to: 'api', label: 'asks for a pod', tone: 'ok' },
          { from: 'api', to: 'p', label: 'starts', tone: 'ok' },
        ],
      },
    ],
  },
  {
    id: 'pipeline',
    label: 'Declarative pipeline',
    title: 'What the Jenkinsfile runs',
    stage: CicdRunStage,
    frames: [
      {
        line: 'Jenkinsfile, in the repository',
        result: { text: 'stages run in order', tone: 'ok' },
        note: 'The Jenkinsfile lives in the repository. Its stages run in order: check out the code, build, then test. Each stage is a group of steps. The whole file is reviewed and versioned like any other code.',
        stages: [
          { name: 'Checkout', jobs: [J('c', 'checkout', 'source code', 'pass')] },
          { name: 'Build', jobs: [J('b', 'mvn package', 'passed', 'pass')] },
          { name: 'Test', jobs: [J('t', 'tests', 'unit + integration', 'run')] },
          { name: 'Deploy', jobs: [J('d', 'deploy', 'waiting', 'wait')] },
        ],
        links: [
          { from: 'c', to: 'b' },
          { from: 'b', to: 't' },
        ],
        focus: ['t'],
      },
      {
        line: 'a test fails',
        result: { text: 'post actions run whatever happened', tone: 'warn' },
        note: 'A test fails. The stage is marked failed, and the later stages are skipped. The post section runs anyway. It publishes the test report and sends a notification, because post conditions such as always and failure run whatever happened.',
        stages: [
          { name: 'Checkout', jobs: [J('c', 'checkout', 'source code', 'pass')] },
          { name: 'Build', jobs: [J('b', 'mvn package', 'passed', 'pass')] },
          { name: 'Test', jobs: [J('t', 'tests', '2 tests failed', 'fail')] },
          { name: 'Deploy', jobs: [J('d', 'deploy', 'skipped', 'skip')] },
        ],
        links: [
          { from: 'c', to: 'b' },
          { from: 'b', to: 't' },
        ],
        post: { title: 'post { … }   runs after the stages', items: [J('p1', 'always', 'publish the report', 'pass'), J('p2', 'failure', 'notify the team', 'pass')] },
        focus: ['t', 'd'],
      },
      {
        line: 'input { message "Deploy?" }',
        result: { text: 'a person approves, then it deploys', tone: 'warn' },
        note: 'When all stages pass, the pipeline can pause on an input step. A person from the release group approves, and only then does the deploy stage run. The approval and the approver are recorded in the build.',
        stages: [
          { name: 'Build', jobs: [J('b', 'mvn package', 'passed', 'pass')] },
          { name: 'Test', jobs: [J('t', 'tests', 'passed', 'pass')] },
          { name: 'Approval', jobs: [J('a', 'input step', 'release group', 'manual')] },
          { name: 'Deploy', jobs: [J('d', 'deploy', 'the same artifact', 'wait')] },
        ],
        links: [
          { from: 'b', to: 't' },
          { from: 't', to: 'a' },
          { from: 'a', to: 'd', label: 'approved' },
        ],
        focus: ['a', 'd'],
      },
    ],
  },
  {
    id: 'multibranch',
    label: 'Multibranch',
    title: 'One Jenkinsfile for every branch',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'Multibranch Pipeline job',
        result: { text: 'a pipeline for every branch', tone: 'ok' },
        note: 'A multibranch job scans the repository. It creates a pipeline for every branch and pull request that has a Jenkinsfile. A new branch gets its pipeline automatically, and a deleted branch loses it.',
        regions: [],
        cards: [
          { id: 'r', c: 0, r: 1, kind: 'file', title: 'Repository', sub: ['branches and', 'pull requests'], tone: 'none' },
          { id: 'm', c: 1, r: 1, kind: 'box', title: 'Multibranch job', sub: ['scans, creates', 'jobs'], tone: 'new' },
          { id: 'p1', c: 2, r: 0, kind: 'box', title: 'main', sub: ['pipeline'], tone: 'ok' },
          { id: 'p2', c: 2, r: 1, kind: 'box', title: 'feature/limits', sub: ['pipeline'], tone: 'ok' },
          { id: 'p3', c: 2, r: 2, kind: 'box', title: 'PR 42', sub: ['pipeline'], tone: 'ok' },
        ],
        links: [
          { from: 'm', to: 'r', label: 'scans', tone: 'ok' },
          { from: 'm', to: 'p1', label: 'creates', tone: 'ok' },
          { from: 'm', to: 'p2', label: 'creates', tone: 'ok' },
          { from: 'm', to: 'p3', label: 'creates', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'branch protection: require the check',
        result: { text: 'merge only when it is green', tone: 'ok' },
        note: 'A pull request is built with the same Jenkinsfile. Jenkins reports the result back to the Git server as a status check. The branch protection rule can then require it to be green before anyone can merge.',
        regions: [],
        cards: [
          { id: 'p', c: 0, r: 0, kind: 'user', title: 'Pull request', sub: ['opened by a', 'developer'], tone: 'none' },
          { id: 'f', c: 1, r: 0, kind: 'box', title: 'Branch pipeline', sub: ['builds and tests', 'it'], tone: 'ok' },
          { id: 's', c: 2, r: 0, kind: 'box', title: 'Status check', sub: ['green or red', 'on the PR'], tone: 'new' },
        ],
        links: [
          { from: 'p', to: 'f', label: 'triggers', tone: 'ok' },
          { from: 'f', to: 's', label: 'reports', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: '@Library("platform") buildJavaService()',
        result: { text: 'one fix reaches every service', tone: 'ok' },
        note: 'With fifty services, copying the same stages into every Jenkinsfile is a burden. A shared library holds the common steps in one repository. Each Jenkinsfile calls one step, and a fix in the library reaches every service.',
        regions: [],
        cards: [
          { id: 'j1', c: 0, r: 0, kind: 'file', title: 'Jenkinsfile', sub: ['payments'], tone: 'ok' },
          { id: 'j2', c: 0, r: 1, kind: 'file', title: 'Jenkinsfile', sub: ['accounts'], tone: 'ok' },
          { id: 'j3', c: 0, r: 2, kind: 'file', title: 'Jenkinsfile', sub: ['cards'], tone: 'ok' },
          { id: 'l', c: 1, r: 1, kind: 'box', title: 'Shared library', sub: ['buildJava', 'Service()'], tone: 'new' },
          { id: 's', c: 2, r: 1, kind: 'box', title: 'Pipelines', sub: ['same stages', 'everywhere'], tone: 'ok' },
        ],
        links: [
          { from: 'j1', to: 'l', label: 'calls', tone: 'ok' },
          { from: 'j2', to: 'l', label: 'calls', tone: 'ok' },
          { from: 'j3', to: 'l', label: 'calls', tone: 'ok' },
          { from: 'l', to: 's', label: 'defines', tone: 'ok' },
        ],
      },
    ],
  },
  {
    id: 'credentials',
    label: 'Credentials',
    title: 'Secrets never live in the Jenkinsfile',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'withCredentials: id registry-creds',
        result: { text: 'the file names an id, not a secret', tone: 'ok' },
        note: 'The registry password is stored once in the Jenkins credentials store, under an id such as registry-creds. The Jenkinsfile only names the id. Nobody who reads or edits the file can see the secret.',
        regions: [],
        cards: [
          { id: 'j', c: 0, r: 0, kind: 'file', title: 'Jenkinsfile', sub: ['registry-creds'], tone: 'none' },
          { id: 'c', c: 1, r: 0, kind: 'box', title: 'Controller', sub: ['looks up the id'], tone: 'ok' },
          { id: 's', c: 2, r: 0, kind: 'vol', title: 'Credentials', sub: ['encrypted,', 'with permissions'], tone: 'new' },
        ],
        links: [
          { from: 'j', to: 'c', label: 'the id', tone: 'ok' },
          { from: 'c', to: 's', label: 'reads', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'inside the withCredentials block',
        result: { text: 'the agent has it only in the block', tone: 'warn' },
        note: 'The controller gives the value to the agent only for that block, as environment variables. If the value is printed, Jenkins masks it in the console log. The agent uses it to push the image to the registry.',
        regions: [],
        cards: [
          { id: 'c', c: 0, r: 0, kind: 'box', title: 'Controller', sub: ['sends the', 'secret'], tone: 'ok' },
          { id: 'a', c: 1, r: 0, kind: 'box', title: 'Agent', sub: ['env var inside', 'the block'], tone: 'warn' },
          { id: 'r', c: 2, r: 0, kind: 'box', title: 'Image registry', sub: ['image pushed'], tone: 'ok' },
        ],
        links: [
          { from: 'c', to: 'a', label: 'in the block', tone: 'warn' },
          { from: 'a', to: 'r', label: 'push', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'the block ends',
        result: { text: 'the secret is gone, the log is masked', tone: 'ok' },
        note: 'When the block ends, the variables are gone. A short-lived credential is even better. The pipeline asks the platform for a token that expires in minutes, so even a leaked log line is harmless a little later.',
        regions: [],
        cards: [
          { id: 'a', c: 0, r: 0, kind: 'box', title: 'Agent', sub: ['block ended,', 'secret removed'], tone: 'ok' },
          { id: 't', c: 1, r: 0, kind: 'box', title: 'Short-lived', sub: ['token', 'expires in minutes'], tone: 'new' },
          { id: 'l', c: 2, r: 0, kind: 'file', title: 'Console log', sub: ['value shown', 'as ****'], tone: 'ok' },
        ],
        links: [
          { from: 'a', to: 't', label: 'prefers', tone: 'ok' },
          { from: 'a', to: 'l', label: 'masked in', tone: 'ok' },
        ],
      },
    ],
  },
];
