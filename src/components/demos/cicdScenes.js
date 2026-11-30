// Frame data for the "CI/CD fundamentals" walk-through. The pipeline and the quality gates are drawn by
// CicdRunStage (stages as columns, jobs inside); branching and the three automation levels by CtStage.

import { CicdRunStage } from './CicdRunStage.jsx';
import { CtStage } from './CtStage.jsx';

const J = (id, name, sub, state) => ({ id, name, sub, state });

export const CICD_SCENES = [
  {
    id: 'pipeline',
    label: 'Pipeline',
    title: 'From a commit to production',
    stage: CicdRunStage,
    frames: [
      {
        line: 'git push',
        result: { text: 'the pipeline starts by itself', tone: 'new' },
        note: 'A developer pushes a commit. The pipeline is started by that event, not by a person, and it runs the same steps for every change. The first stage compiles the code and runs the fast unit tests.',
        stages: [
          { name: 'Build', jobs: [J('c', 'compile', 'passed', 'pass'), J('u', 'unit tests', 'running', 'run')] },
          { name: 'Gates', jobs: [J('cov', 'coverage', 'waiting', 'wait'), J('scan', 'scans', 'waiting', 'wait')] },
          { name: 'Package', jobs: [J('img', 'image', 'waiting', 'wait')] },
          { name: 'Deploy', jobs: [J('test', 'test env', 'waiting', 'wait'), J('prod', 'production', 'waiting', 'wait')] },
        ],
        links: [{ from: 'u', to: 'cov' }],
        focus: ['c', 'u'],
      },
      {
        line: 'quality gates, then one artifact',
        result: { text: 'built once: app:1.4.2', tone: 'ok' },
        note: 'Quality gates check the result: test coverage, static analysis, and a scan of the libraries and of the image. If every gate passes, the pipeline packages one artifact, here the image app:1.4.2. It is built once and never rebuilt for another environment.',
        stages: [
          { name: 'Build', jobs: [J('c', 'compile', 'passed', 'pass'), J('u', 'unit tests', 'passed', 'pass')] },
          { name: 'Gates', jobs: [J('cov', 'coverage', 'passed', 'pass'), J('scan', 'scans', 'passed', 'pass')] },
          { name: 'Package', jobs: [J('img', 'image', 'app:1.4.2', 'pass')] },
          { name: 'Deploy', jobs: [J('test', 'test env', 'waiting', 'wait'), J('prod', 'production', 'waiting', 'wait')] },
        ],
        links: [
          { from: 'u', to: 'cov' },
          { from: 'scan', to: 'img' },
        ],
        focus: ['cov', 'scan', 'img'],
      },
      {
        line: 'promote the same image',
        result: { text: 'only the configuration differs', tone: 'ok' },
        note: 'The artifact is stored in a registry and then promoted through the environments. The same image goes to the test environment, where integration tests run. Then, after an approval where the process needs one, it goes to production.',
        stages: [
          { name: 'Registry', jobs: [J('reg', 'app:1.4.2', 'built once', 'pass')] },
          { name: 'Test env', jobs: [J('it', 'integration', 'tests passed', 'pass')] },
          { name: 'Approval', jobs: [J('ok', 'sign-off', 'a person decides', 'manual')] },
          { name: 'Production', jobs: [J('go', 'deploy', 'the same image', 'wait')] },
        ],
        links: [
          { from: 'reg', to: 'it', label: 'deploy' },
          { from: 'it', to: 'ok' },
          { from: 'ok', to: 'go', label: 'promote' },
        ],
        focus: ['ok', 'go'],
      },
      {
        line: 'after the deployment',
        result: { text: 'a bad release is rolled back', tone: 'warn' },
        note: 'The pipeline does not end at the deployment. A smoke test checks that the new version answers, and monitoring watches errors and latency. If they get worse, the previous version is restored. That is why every release must be easy to roll back.',
        stages: [
          { name: 'Production', jobs: [J('p', 'version 1.4.2', 'deployed', 'pass')] },
          { name: 'Verify', jobs: [J('smoke', 'smoke test', 'health check', 'pass'), J('mon', 'monitoring', 'errors, latency', 'run')] },
          { name: 'Rollback', jobs: [J('rb', 'roll back', 'previous version', 'manual')] },
        ],
        links: [
          { from: 'p', to: 'smoke', label: 'verify' },
          { from: 'mon', to: 'rb', label: 'if worse' },
        ],
        focus: ['mon', 'rb'],
      },
    ],
  },
  {
    id: 'delivery',
    label: 'Delivery or deployment',
    title: 'Three levels of automation',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'continuous integration',
        result: { text: 'main is always green', tone: 'ok' },
        note: 'Continuous integration is the base. Everyone merges small changes into the main branch often, and every merge is built and tested automatically. The result is a main branch that is always green and ready to be released.',
        regions: [{ id: 'ci', title: 'Continuous integration', c: 0, r: 0, cw: 3, rh: 1 }],
        cards: [
          { id: 'c', c: 0, r: 0, kind: 'file', title: 'Commit', sub: ['merged to main'], tone: 'new' },
          { id: 't', c: 1, r: 0, kind: 'box', title: 'Build and test', sub: ['automatic', 'every time'], tone: 'ok' },
          { id: 'r', c: 2, r: 0, kind: 'box', title: 'Release candidate', sub: ['main is green'], tone: 'ok' },
        ],
        links: [
          { from: 'c', to: 't', label: 'triggers', tone: 'ok' },
          { from: 't', to: 'r', label: 'makes', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'continuous delivery',
        result: { text: 'a person decides when', tone: 'warn' },
        note: 'Continuous delivery adds an automated path to production. Every release candidate is ready to go live, but a person decides when. A bank often stops here, because a change approval or a release window is required.',
        regions: [{ id: 'cd', title: 'Continuous delivery', c: 0, r: 0, cw: 3, rh: 1 }],
        cards: [
          { id: 'r', c: 0, r: 0, kind: 'box', title: 'Release candidate', sub: ['tested, packaged'], tone: 'ok' },
          { id: 'a', c: 1, r: 0, kind: 'user', title: 'Approval', sub: ['a person decides'], tone: 'warn' },
          { id: 'p', c: 2, r: 0, kind: 'box', title: 'Production', sub: ['one click', 'same steps'], tone: 'ok' },
        ],
        links: [
          { from: 'r', to: 'a', label: 'waits', tone: 'warn' },
          { from: 'a', to: 'p', label: 'deploys', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'continuous deployment',
        result: { text: 'no human step', tone: 'ok' },
        note: 'Continuous deployment removes the human step. Every change that passes all the checks goes to production automatically. It needs strong automated tests, feature flags and fast rollback, and it is rare in regulated systems.',
        regions: [{ id: 'dp', title: 'Continuous deployment', c: 0, r: 0, cw: 3, rh: 1 }],
        cards: [
          { id: 'r', c: 0, r: 0, kind: 'box', title: 'Release candidate', sub: ['passed everything'], tone: 'ok' },
          { id: 'k', c: 1, r: 0, kind: 'box', title: 'Automated checks', sub: ['tests, canary', 'metrics'], tone: 'new' },
          { id: 'p', c: 2, r: 0, kind: 'box', title: 'Production', sub: ['automatic'], tone: 'ok' },
        ],
        links: [
          { from: 'r', to: 'k', label: 'runs', tone: 'ok' },
          { from: 'k', to: 'p', label: 'if healthy', tone: 'ok' },
        ],
      },
    ],
  },
  {
    id: 'branching',
    label: 'Branching',
    title: 'Short branches keep integration cheap',
    stage: CtStage,
    frames: [
      {
        view: 'timeline',
        line: 'a feature branch open for 3 weeks',
        result: { text: 'a big merge full of conflicts', tone: 'bad' },
        note: 'A branch that lives for weeks drifts away from main. Everyone else keeps changing the same files. So the final merge is large, full of conflicts and risky, and nobody knows whether the combination works until the end. Continuous integration tries to avoid exactly this.',
        axis: { to: 21, unit: ' d', ticks: [0, 7, 14, 21] },
        lanes: [
          { id: 'main', title: 'main', sub: 'changes every day', segs: [{ from: 0, to: 21, text: 'other people keep changing the same files', tone: 'none' }] },
          { id: 'feat', title: 'Feature branch', sub: 'open for 3 weeks', segs: [{ from: 0, to: 21, text: 'drifting away from main', tone: 'warn' }], marks: [{ at: 21, text: 'big merge', tone: 'bad' }] },
        ],
      },
      {
        view: 'timeline',
        line: 'trunk-based development',
        result: { text: 'small, reviewed, merged within a day', tone: 'ok' },
        note: 'In trunk-based development, a branch lives for hours or a day. It becomes a pull request, which a person reviews and the pipeline checks. Then it is merged into main. Small changes are easy to review, easy to merge and easy to revert.',
        axis: { to: 21, unit: ' d', ticks: [0, 7, 14, 21] },
        lanes: [
          { id: 'main', title: 'main', sub: 'always releasable', segs: [{ from: 0, to: 21, text: 'green, and deployed often', tone: 'ok' }] },
          { id: 'b1', title: 'Short branch 1', sub: 'review + pipeline', segs: [{ from: 1, to: 2, text: 'PR', tone: 'new' }], marks: [{ at: 2, text: 'merged', tone: 'ok' }] },
          { id: 'b2', title: 'Short branch 2', sub: 'review + pipeline', segs: [{ from: 6, to: 7, text: 'PR', tone: 'new' }], marks: [{ at: 7, text: 'merged', tone: 'ok' }] },
          { id: 'b3', title: 'Short branch 3', sub: 'review + pipeline', segs: [{ from: 13, to: 14, text: 'PR', tone: 'new' }], marks: [{ at: 14, text: 'merged', tone: 'ok' }] },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'if (featureFlag.isOn("new-limits"))',
        result: { text: 'integrated every day, shown when ready', tone: 'ok' },
        note: 'A feature that takes weeks does not need a long branch. Merge it in small pieces behind a feature flag that is off in production. The code is integrated and deployed every day, and the flag decides when users see it.',
        regions: [],
        cards: [
          { id: 'u', c: 0, r: 0, kind: 'file', title: 'Unfinished code', sub: ['merged in small', 'pieces'], tone: 'warn' },
          { id: 'm', c: 1, r: 0, kind: 'box', title: 'main', sub: ['deployed daily'], tone: 'ok' },
          { id: 'f', c: 2, r: 0, kind: 'box', title: 'Feature flag', sub: ['off in production'], tone: 'new' },
        ],
        links: [
          { from: 'u', to: 'm', label: 'merged', tone: 'ok' },
          { from: 'f', to: 'm', label: 'hides it', tone: 'warn' },
        ],
      },
    ],
  },
  {
    id: 'gates',
    label: 'Quality gates',
    title: 'Each gate can stop the pipeline',
    stage: CicdRunStage,
    frames: [
      {
        line: 'git push',
        result: { text: 'gates run from fastest to slowest', tone: 'new' },
        note: 'A pipeline is a series of gates. Unit tests run first, because they are the fastest. Then comes static analysis for bugs and code smells, and then a scan of the third-party libraries. A change goes forward only while every gate passes.',
        stages: [
          { name: 'Unit tests', jobs: [J('u', 'unit tests', 'all green', 'pass')] },
          { name: 'Static analysis', jobs: [J('s', 'analysis', 'no new issues', 'pass')] },
          { name: 'Dependency scan', jobs: [J('d', 'scan', 'checking libraries', 'run')] },
          { name: 'Publish', jobs: [J('p', 'artifact', 'waiting', 'wait')] },
        ],
        links: [
          { from: 'u', to: 's', label: 'then' },
          { from: 's', to: 'd', label: 'then' },
          { from: 'd', to: 'p' },
        ],
        focus: ['d'],
      },
      {
        line: 'critical CVE found in a library',
        result: { text: 'the gate fails, the pipeline stops', tone: 'bad' },
        note: 'The scan finds a library with a critical known vulnerability. The gate fails and the pipeline stops. Nothing is published and nothing is deployed. The developer gets the report at once, while the change is still fresh in mind.',
        stages: [
          { name: 'Unit tests', jobs: [J('u', 'unit tests', 'all green', 'pass')] },
          { name: 'Static analysis', jobs: [J('s', 'analysis', 'no new issues', 'pass')] },
          { name: 'Dependency scan', jobs: [J('d', 'scan', 'critical CVE', 'fail')] },
          { name: 'Publish', jobs: [J('p', 'artifact', 'not published', 'skip')] },
        ],
        links: [
          { from: 'u', to: 's' },
          { from: 's', to: 'd' },
        ],
        focus: ['d', 'p'],
      },
      {
        line: 'upgrade the library, push again',
        result: { text: 'all green, the artifact is published', tone: 'ok' },
        note: 'The developer upgrades the library and pushes again. The pipeline runs from the start, every gate now passes, and the artifact is published. A failing pipeline is a normal, cheap event. The team rule is to fix it first.',
        stages: [
          { name: 'Unit tests', jobs: [J('u', 'unit tests', 'all green', 'pass')] },
          { name: 'Static analysis', jobs: [J('s', 'analysis', 'no new issues', 'pass')] },
          { name: 'Dependency scan', jobs: [J('d', 'scan', 'no known CVE', 'pass')] },
          { name: 'Publish', jobs: [J('p', 'artifact', 'safe to publish', 'pass')] },
        ],
        links: [
          { from: 'u', to: 's' },
          { from: 's', to: 'd' },
          { from: 'd', to: 'p', label: 'publish' },
        ],
        focus: ['d', 'p'],
      },
    ],
  },
];
