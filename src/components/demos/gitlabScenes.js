// Frame data for the GitLab CI/CD walk-through. Pipelines are drawn by CicdRunStage (stages as columns, jobs
// inside); runners, artifacts and the cache by CtStage as a grid of cards.

import { CicdRunStage } from './CicdRunStage.jsx';
import { CtStage } from './CtStage.jsx';

const J = (id, name, sub, state) => ({ id, name, sub, state });

export const GITLAB_SCENES = [
  {
    id: 'pipeline',
    label: 'Stages and jobs',
    title: 'From .gitlab-ci.yml to a pipeline',
    stage: CicdRunStage,
    frames: [
      {
        line: 'git push   (or a merge request)',
        result: { text: 'GitLab reads .gitlab-ci.yml', tone: 'new' },
        note: 'A push or a merge request makes GitLab read .gitlab-ci.yml from the repository. The file lists the stages in order, and the jobs. Each job belongs to one stage. The result is one pipeline for that commit.',
        stages: [
          { name: 'build', jobs: [J('b', 'package', 'waiting', 'wait')] },
          { name: 'test', jobs: [J('u', 'unit tests', 'waiting', 'wait'), J('s', 'security scan', 'waiting', 'wait')] },
          { name: 'deploy', jobs: [J('t', 'deploy test', 'waiting', 'wait'), J('p', 'production', 'manual', 'manual')] },
        ],
        links: [],
      },
      {
        line: 'stages run in order, jobs in a stage run together',
        result: { text: 'a failed job stops the next stage', tone: 'ok' },
        note: 'Stages run one after another: build, test, deploy. The jobs inside a stage run in parallel. Here the unit tests and a security scan run at the same time. If any job in a stage fails, the next stage does not start.',
        stages: [
          { name: 'build', jobs: [J('b', 'package', 'passed', 'pass')] },
          { name: 'test', jobs: [J('u', 'unit tests', 'running', 'run'), J('s', 'security scan', 'running', 'run')] },
          { name: 'deploy', jobs: [J('t', 'deploy test', 'waiting', 'wait'), J('p', 'production', 'manual', 'manual')] },
        ],
        links: [
          { from: 'b', to: 'u' },
          { from: 'b', to: 's' },
          { from: 'u', to: 't' },
        ],
        focus: ['u', 's'],
      },
      {
        line: 'when: manual',
        result: { text: 'a person presses play', tone: 'warn' },
        note: 'The deploy job to production is manual and protected. A person with the right role presses the play button. GitLab records the deployment against the production environment, with a link back to the commit and the pipeline.',
        stages: [
          { name: 'build', jobs: [J('b', 'package', 'passed', 'pass')] },
          { name: 'test', jobs: [J('u', 'unit tests', 'passed', 'pass'), J('s', 'security scan', 'passed', 'pass')] },
          { name: 'deploy', jobs: [J('t', 'deploy test', 'passed', 'pass'), J('p', 'production', 'protected, manual', 'manual')] },
        ],
        links: [{ from: 'u', to: 't' }],
        focus: ['p'],
      },
    ],
  },
  {
    id: 'runners',
    label: 'Runners',
    title: 'Where the jobs actually run',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'a runner asks GitLab for a job',
        result: { text: 'GitLab does not run jobs itself', tone: 'ok' },
        note: 'GitLab itself does not run jobs. A runner is a separate program that asks GitLab for work. Shared runners serve all projects, group runners serve one group, and a project runner serves one project. A project runner can sit, for example, inside a restricted network.',
        regions: [],
        cards: [
          { id: 'g', c: 0, r: 0, kind: 'box', title: 'GitLab server', sub: ['holds the pipeline'], tone: 'new' },
          { id: 'r', c: 1, r: 0, kind: 'box', title: 'Runner', sub: ['polls for jobs'], tone: 'ok' },
          { id: 'j', c: 2, r: 0, kind: 'file', title: 'Job', sub: ['script from', 'the YAML'], tone: 'none' },
        ],
        links: [
          { from: 'r', to: 'g', label: 'asks', tone: 'ok' },
          { from: 'r', to: 'j', label: 'runs', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'executor: docker',
        result: { text: 'a fresh container for every job', tone: 'ok' },
        note: 'The executor of the runner decides how a job runs. With the Docker executor, every job starts in a fresh container made from the image that the job names, for example Maven with Java 21. The container is removed afterwards.',
        regions: [{ id: 'h', title: 'Runner host', c: 0, r: 0, cw: 3, rh: 1 }],
        cards: [
          { id: 'r', c: 0, r: 0, kind: 'box', title: 'Runner', sub: ['docker executor'], tone: 'ok' },
          { id: 'c', c: 1, r: 0, kind: 'box', title: 'Job container', sub: ['maven 3.9', 'JDK 21'], tone: 'new' },
          { id: 's', c: 2, r: 0, kind: 'box', title: 'Service', sub: ['postgres for', 'the tests'], tone: 'ok' },
        ],
        links: [
          { from: 'r', to: 'c', label: 'starts', tone: 'ok' },
          { from: 'c', to: 's', label: 'talks to', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'executor: kubernetes',
        result: { text: 'one pod per job, no Docker daemon', tone: 'ok' },
        note: 'On Kubernetes, the runner starts each job as a pod. So the capacity of the cluster is shared, and builds scale out. To build container images inside a pod, use a tool such as Kaniko. It needs no privileged Docker daemon.',
        regions: [{ id: 'k', title: 'Kubernetes cluster', c: 1, r: 0, cw: 2, rh: 1 }],
        cards: [
          { id: 'r', c: 0, r: 0, kind: 'box', title: 'Runner', sub: ['kubernetes', 'executor'], tone: 'ok' },
          { id: 'p', c: 1, r: 0, kind: 'box', title: 'Job pod', sub: ['one pod', 'per job'], tone: 'new' },
          { id: 'n', c: 2, r: 0, kind: 'box', title: 'Kaniko', sub: ['builds the image', 'no Docker daemon'], tone: 'ok' },
        ],
        links: [
          { from: 'r', to: 'p', label: 'creates', tone: 'ok' },
          { from: 'p', to: 'n', label: 'runs', tone: 'ok' },
        ],
      },
    ],
  },
  {
    id: 'artifacts',
    label: 'Artifacts and cache',
    title: 'Passing files and saving time',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'artifacts: paths: [target/app.jar]',
        result: { text: 'a result that later jobs receive', tone: 'ok' },
        note: 'Every job starts clean, so files do not carry over by themselves. The build job lists its JAR under artifacts. GitLab uploads it, and later jobs of the same pipeline download it automatically. This is how the same file reaches the test and deploy jobs.',
        regions: [],
        cards: [
          { id: 'b', c: 0, r: 0, kind: 'box', title: 'Build job', sub: ['makes app.jar'], tone: 'ok' },
          { id: 'a', c: 1, r: 0, kind: 'vol', title: 'Artifact', sub: ['app.jar', 'kept 1 week'], tone: 'new' },
          { id: 't', c: 2, r: 0, kind: 'box', title: 'Test job', sub: ['downloads it'], tone: 'ok' },
        ],
        links: [
          { from: 'b', to: 'a', label: 'uploads', tone: 'ok' },
          { from: 'a', to: 't', label: 'downloads', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'cache: key from pom.xml',
        result: { text: 'a shortcut, never a promise', tone: 'warn' },
        note: 'A cache is different. It stores things that speed up later pipelines, such as the Maven repository, keyed by a hash of pom.xml. It is best effort, so a job must still work when the cache is empty. Artifacts are results. A cache is only a shortcut.',
        regions: [],
        cards: [
          { id: 'j', c: 0, r: 1, kind: 'box', title: 'Build job', sub: ['needs the', 'dependencies'], tone: 'ok' },
          { id: 'c', c: 2, r: 0, kind: 'vol', title: 'Cache', sub: ['.m2', 'key from pom.xml'], tone: 'new' },
          { id: 'm', c: 2, r: 2, kind: 'box', title: 'Maven Central', sub: ['only on a miss'], tone: 'none' },
        ],
        links: [
          { from: 'j', to: 'c', label: 'restores', tone: 'ok' },
          { from: 'j', to: 'm', label: 'if missing', tone: 'warn', dashed: true },
        ],
      },
    ],
  },
  {
    id: 'rules',
    label: 'Rules and merge requests',
    title: 'Different pipelines for different events',
    stage: CicdRunStage,
    frames: [
      {
        line: 'rules: if merge request event',
        result: { text: 'fast feedback, nothing deployed', tone: 'ok' },
        note: 'Rules decide when a job exists. In a merge request pipeline, the build, the tests and the scans run, and the deploy jobs are left out. The author gets fast feedback on the change, and nothing is deployed from a branch nobody has reviewed.',
        stages: [
          { name: 'build', jobs: [J('b', 'package', 'passed', 'pass')] },
          { name: 'test', jobs: [J('u', 'unit tests', 'passed', 'pass'), J('s', 'security scan', 'passed', 'pass')] },
          { name: 'image', jobs: [J('i', 'image', 'not in this pipeline', 'off')] },
          { name: 'deploy', jobs: [J('d', 'deploy test', 'not in this pipeline', 'off'), J('p', 'production', 'not in this pipeline', 'off')] },
        ],
        links: [{ from: 'b', to: 'u' }],
        focus: ['i', 'd', 'p'],
      },
      {
        line: 'rules: if branch is main',
        result: { text: 'build, test, image, deploy to test', tone: 'ok' },
        note: 'After the merge, the pipeline on main has more jobs. The image is built and pushed, and the change is deployed to the test environment automatically. Production stays manual. One file describes all of this, and the rules keep each pipeline small and relevant.',
        stages: [
          { name: 'build', jobs: [J('b', 'package', 'passed', 'pass')] },
          { name: 'test', jobs: [J('u', 'unit tests', 'passed', 'pass'), J('s', 'security scan', 'passed', 'pass')] },
          { name: 'image', jobs: [J('i', 'image', 'pushed', 'pass')] },
          { name: 'deploy', jobs: [J('d', 'deploy test', 'automatic', 'pass'), J('p', 'production', 'manual', 'manual')] },
        ],
        links: [
          { from: 'b', to: 'u' },
          { from: 's', to: 'i' },
          { from: 'i', to: 'd' },
        ],
        focus: ['i', 'd', 'p'],
      },
      {
        line: 'needs: [build]',
        result: { text: 'a job starts when its needs finish', tone: 'ok' },
        note: 'The needs keyword turns stages into a graph. A job with needs starts as soon as the jobs it depends on have finished. It does not wait for the rest of its stage. A slow job in the test stage no longer holds up the image build, and the pipeline finishes sooner.',
        stages: [
          { name: 'build', jobs: [J('b', 'package', 'finished', 'pass')] },
          { name: 'test', jobs: [J('s', 'slow tests', 'still running', 'run')] },
          { name: 'image', jobs: [J('i', 'image', 'needs: package', 'run')] },
        ],
        links: [
          { from: 'b', to: 's', label: 'starts' },
          { from: 'b', to: 'i', label: 'starts at once' },
        ],
        focus: ['i'],
      },
    ],
  },
];
