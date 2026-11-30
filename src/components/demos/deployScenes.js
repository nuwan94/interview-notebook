// Frame data for the "Deployment strategies" walk-through. Every scene is drawn by CtStage: rolling updates as
// stacks of pods, blue-green and the database steps as a grid, and canary as bars and a timeline.

import { CtStage } from './CtStage.jsx';

const L = (id, text, tone, tag, more = {}) => ({ id, text, tone, tag, ...more });

export const DEPLOY_SCENES = [
  {
    id: 'rolling',
    label: 'Rolling update',
    title: 'Replace the pods a few at a time',
    stage: CtStage,
    frames: [
      {
        view: 'layers',
        line: 'kubectl set image deployment/payments app=payments:2',
        result: { text: 'one new pod starts', tone: 'new' },
        note: 'A rolling update is the default in Kubernetes. The service runs three pods of version 1, and the load balancer sends traffic to all of them. A new image is applied, so the controller starts to replace the pods one by one. The first pod of version 2 is still starting.',
        stacks: [
          { id: 'v1', order: 'down', title: 'Version 1', sub: '3 pods', layers: [L('a', 'Pod 1', 'ok', 'serving'), L('b', 'Pod 2', 'ok', 'serving'), L('c', 'Pod 3', 'ok', 'serving')] },
          { id: 'v2', order: 'down', title: 'Version 2', sub: '1 pod', tone: 'new', layers: [L('d', 'Pod 4', 'warn', 'starting')] },
        ],
        focus: ['v2/d'],
      },
      {
        view: 'layers',
        line: 'readiness probe passes',
        result: { text: 'then one old pod stops', tone: 'ok' },
        note: 'A new pod gets traffic only after its readiness probe succeeds. Then one old pod is stopped, after it finishes the requests it is serving. maxSurge and maxUnavailable limit how many pods may be extra or missing, so capacity never drops far.',
        stacks: [
          { id: 'v1', order: 'down', title: 'Version 1', sub: '2 pods, 1 draining', layers: [L('a', 'Pod 1', 'ok', 'serving'), L('b', 'Pod 2', 'ok', 'serving'), L('c', 'Pod 3', 'off', 'draining', { off: true })] },
          { id: 'v2', order: 'down', title: 'Version 2', sub: '1 pod', tone: 'ok', layers: [L('d', 'Pod 4', 'ok', 'serving')] },
        ],
        focus: ['v2/d', 'v1/c'],
      },
      {
        view: 'layers',
        line: 'the loop repeats',
        result: { text: 'no downtime, no extra environment', tone: 'ok' },
        note: 'The loop repeats until every pod runs version 2. There was no downtime and no second environment. The price is that versions 1 and 2 served requests at the same time during the update. So they must be compatible, including their database schema.',
        stacks: [
          { id: 'v1', order: 'down', title: 'Version 1', sub: '0 pods, replaced', layers: [L('z', 'no pods', 'off', null, { off: true })] },
          { id: 'v2', order: 'down', title: 'Version 2', sub: '3 pods, all traffic', tone: 'ok', layers: [L('d', 'Pod 4', 'ok', 'serving'), L('e', 'Pod 5', 'ok', 'serving'), L('f', 'Pod 6', 'ok', 'serving')] },
        ],
      },
      {
        view: 'layers',
        line: 'version 2 has a bug',
        result: { text: 'the rollout stops, users are safe', tone: 'warn' },
        note: 'Suppose version 2 has a bug and its pods never become ready. The rollout stops, the old pods keep serving all the traffic, and users are not affected. kubectl rollout undo then returns to version 1. This is why the readiness probe must test something real.',
        stacks: [
          { id: 'v2', order: 'down', title: 'Version 2', sub: 'never ready', tone: 'bad', layers: [L('d', 'Pod 4', 'bad', 'not ready')] },
          { id: 'v1', order: 'down', title: 'Version 1', sub: 'still serves all traffic', tone: 'ok', layers: [L('a', 'Pod 1', 'ok', 'serving'), L('b', 'Pod 2', 'ok', 'serving'), L('c', 'Pod 3', 'ok', 'serving')] },
        ],
        focus: ['v2/d'],
      },
    ],
  },
  {
    id: 'bluegreen',
    label: 'Blue-green',
    title: 'Two complete environments and a switch',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'router → blue',
        result: { text: 'green is tested with no users', tone: 'ok' },
        note: 'Blue is live with version 1 and takes all the traffic. Green is an identical second environment. Version 2 is deployed there and tested with no users on it. Nothing that the users see has changed yet.',
        regions: [],
        cards: [
          { id: 'r', c: 0, r: 1, kind: 'box', title: 'Router', sub: ['all traffic', 'to blue'], tone: 'new' },
          { id: 'b', c: 2, r: 0, kind: 'box', title: 'Blue', sub: ['live, version 1'], tone: 'ok' },
          { id: 'g', c: 2, r: 2, kind: 'box', title: 'Green', sub: ['idle, version 2', 'tested'], tone: 'new' },
        ],
        links: [
          { from: 'r', to: 'b', label: 'all traffic', tone: 'ok' },
          { from: 'r', to: 'g', label: 'none yet', tone: 'warn', dashed: true },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'router → green',
        result: { text: 'one switch moves all traffic', tone: 'ok' },
        note: 'The cut-over is one change at the router: a load balancer rule or a service selector. All traffic moves to green at once. Blue stays running and untouched for as long as the team wants a quick way back.',
        regions: [],
        cards: [
          { id: 'r', c: 0, r: 1, kind: 'box', title: 'Router', sub: ['switched', 'to green'], tone: 'new' },
          { id: 'b', c: 2, r: 0, kind: 'box', title: 'Blue', sub: ['idle, version 1', 'kept'], tone: 'none' },
          { id: 'g', c: 2, r: 2, kind: 'box', title: 'Green', sub: ['live, version 2'], tone: 'ok' },
        ],
        links: [
          { from: 'r', to: 'g', label: 'all traffic', tone: 'ok' },
          { from: 'r', to: 'b', label: 'none now', tone: 'warn', dashed: true },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'errors rise on green',
        result: { text: 'roll back in seconds', tone: 'warn' },
        note: 'If the metrics get worse, the rollback is the same switch in reverse, and it takes seconds, because blue is still there. If everything is fine, blue is removed or becomes the next idle environment. The cost is running two full environments for a while.',
        regions: [],
        cards: [
          { id: 'm', c: 0, r: 0, kind: 'box', title: 'Monitoring', sub: ['errors rise', 'on green'], tone: 'bad' },
          { id: 'r', c: 1, r: 0, kind: 'box', title: 'Router', sub: ['switched back'], tone: 'warn' },
          { id: 'b', c: 2, r: 0, kind: 'box', title: 'Blue', sub: ['live again', 'version 1'], tone: 'ok' },
          { id: 'g', c: 2, r: 1, kind: 'box', title: 'Green', sub: ['version 2', 'out of traffic'], tone: 'none' },
        ],
        links: [
          { from: 'm', to: 'r', label: 'triggers', tone: 'bad' },
          { from: 'r', to: 'b', label: 'all traffic', tone: 'ok' },
        ],
      },
    ],
  },
  {
    id: 'canary',
    label: 'Canary',
    title: 'Try the new version on a few users first',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'traffic split: 95% / 5%',
        result: { text: 'only a few users see version 2', tone: 'ok' },
        note: 'A canary release sends a small share of the real traffic, for example 5 percent, to the new version. The other 95 percent stay on the stable version. If something is wrong, only a few users are affected.',
        regions: [],
        cards: [
          { id: 't', c: 0, r: 1, kind: 'box', title: 'Traffic split', sub: ['95% / 5%'], tone: 'new' },
          { id: 's', c: 2, r: 0, kind: 'box', title: 'Stable', sub: ['version 1', '95% of users'], tone: 'ok' },
          { id: 'c', c: 2, r: 2, kind: 'box', title: 'Canary', sub: ['version 2', '5% of users'], tone: 'warn' },
        ],
        links: [
          { from: 't', to: 's', label: '95%', tone: 'ok' },
          { from: 't', to: 'c', label: '5%', tone: 'warn' },
        ],
      },
      {
        view: 'bars',
        line: 'compare the same metrics',
        result: { text: 'the canary looks healthy', tone: 'ok' },
        note: 'The two versions are compared on the same metrics: the error rate, the latency, and a business signal such as payment success. Tools such as Argo Rollouts or Flagger can do this comparison automatically and decide the next step.',
        bars: [
          { id: 's', title: 'Stable, version 1', sub: 'error rate', total: 1, unit: ' %', segs: [{ value: 0.2, text: '0.2%', tone: 'ok' }], limit: { at: 0.5, text: 'limit 0.5%', tone: 'warn' } },
          { id: 'c', title: 'Canary, version 2', sub: 'error rate', total: 1, unit: ' %', segs: [{ value: 0.2, text: '0.2%', tone: 'ok' }], limit: { at: 0.5, text: 'limit 0.5%', tone: 'warn' } },
        ],
      },
      {
        view: 'timeline',
        line: 'a check at every step',
        result: { text: 'the share grows in steps', tone: 'ok' },
        note: 'The numbers are healthy, so the share grows in steps: 5, 25, 50 and then 100 percent, with a check at every step. At 100 percent the canary becomes the new stable version, and the old one is removed.',
        axis: { to: 4, unit: '', ticks: [0, 1, 2, 3, 4] },
        lanes: [
          {
            id: 'c',
            title: 'Canary share',
            sub: 'of all traffic',
            segs: [
              { from: 0, to: 1, text: '5%', tone: 'new' },
              { from: 1, to: 2, text: '25%', tone: 'new' },
              { from: 2, to: 3, text: '50%', tone: 'ok' },
              { from: 3, to: 4, text: '100%', tone: 'ok' },
            ],
            marks: [{ at: 4, text: 'new stable', tone: 'ok' }],
          },
          { id: 's', title: 'Stable share', sub: 'shrinks to zero', segs: [{ from: 0, to: 1, text: '95%', tone: 'ok' }, { from: 1, to: 2, text: '75%', tone: 'ok' }, { from: 2, to: 3, text: '50%', tone: 'none' }] },
        ],
      },
      {
        view: 'bars',
        line: 'threshold crossed, set the split back to 0',
        result: { text: 'few users were affected', tone: 'warn' },
        note: 'If the errors of the canary rise, the split is set back to zero. Only the small share of users who were on the canary saw a problem. This small blast radius is the main benefit of a canary over moving all traffic at once.',
        bars: [
          { id: 's', title: 'Stable, version 1', sub: 'error rate', total: 1, unit: ' %', segs: [{ value: 0.2, text: '0.2%', tone: 'ok' }], limit: { at: 0.5, text: 'limit 0.5%', tone: 'warn' } },
          { id: 'c', title: 'Canary, version 2', sub: 'error rate, rolled back', total: 1, unit: ' %', segs: [{ value: 0.9, text: '0.9%', tone: 'bad' }], limit: { at: 0.5, text: 'limit 0.5%', tone: 'bad' } },
        ],
      },
    ],
  },
  {
    id: 'database',
    label: 'Database changes',
    title: 'Expand and contract',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'rename column name → full_name',
        result: { text: 'a plain rename breaks version 1', tone: 'bad' },
        note: 'During a rolling or canary release, the old and the new version run at the same time against one database. A change that renames or drops a column breaks the old version at once. So the schema must change in compatible steps.',
        regions: [],
        cards: [
          { id: 'o', c: 0, r: 0, kind: 'box', title: 'Old version', sub: ['reads name'], tone: 'ok' },
          { id: 'n', c: 0, r: 1, kind: 'box', title: 'New version', sub: ['reads full_name'], tone: 'new' },
          { id: 'd', c: 2, r: 0, kind: 'vol', title: 'Database', sub: ['one schema', 'for both'], tone: 'warn' },
        ],
        links: [
          { from: 'o', to: 'd', label: 'reads', tone: 'ok' },
          { from: 'n', to: 'd', label: 'reads', tone: 'warn' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'step 1, expand',
        result: { text: 'add the new column, keep the old one', tone: 'ok' },
        note: 'Step one is to expand. A migration adds the new column and keeps the old one. Nothing is removed, so the old version still works. Then the new version is deployed. It writes both columns, and it reads the new one.',
        regions: [],
        cards: [
          { id: 'm', c: 0, r: 0, kind: 'file', title: 'Migration', sub: ['adds full_name', 'keeps name'], tone: 'new' },
          { id: 'd', c: 1, r: 0, kind: 'vol', title: 'Database', sub: ['name', 'full_name'], tone: 'ok' },
          { id: 'n', c: 2, r: 0, kind: 'box', title: 'New version', sub: ['writes both', 'columns'], tone: 'ok' },
        ],
        links: [
          { from: 'm', to: 'd', label: 'adds', tone: 'ok' },
          { from: 'n', to: 'd', label: 'writes', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'step 2, contract',
        result: { text: 'drop the old column last', tone: 'ok' },
        note: 'Step two is to contract. When no old version is running and a rollback is no longer needed, a later release stops writing the old column. A final migration then removes it. Each step can be rolled back on its own.',
        regions: [],
        cards: [
          { id: 'n', c: 0, r: 0, kind: 'box', title: 'New version', sub: ['uses only', 'full_name'], tone: 'ok' },
          { id: 'd', c: 1, r: 0, kind: 'vol', title: 'Database', sub: ['only full_name', 'is left'], tone: 'ok' },
          { id: 'm', c: 2, r: 0, kind: 'file', title: 'Migration', sub: ['drops the', 'old column'], tone: 'warn' },
        ],
        links: [
          { from: 'n', to: 'd', label: 'uses', tone: 'ok' },
          { from: 'm', to: 'd', label: 'removes name', tone: 'warn' },
        ],
      },
    ],
  },
];
