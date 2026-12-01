// Frame data for the "AWS CloudFormation" walk-through, drawn by BoardStage.

import { BoardStage } from './BoardStage.jsx';

const box = (id, x, y, w, title, lines, tone = 'none', o = {}) => ({ id, x, y, w, title, lines, mono: true, tone, ...o });
const C1 = 14, C2 = 230, C3 = 446, W = 180;

/* ---------- template to stack ---------- */
const stackFrames = [
  {
    h: 250,
    line: 'Resources: StatementsBucket',
    result: { text: 'a template lists the wanted resources', tone: 'ok' },
    cards: [
      box('t', C1, 70, W, 'template.yaml', ['parameters, resources,', 'outputs'], 'new'),
      box('c', C2, 70, W, 'CloudFormation', ['reads it and finds', 'the order'], 'ok'),
      box('s', C3, 70, W, 'stack', ['one unit that holds', 'the resources'], 'ok'),
      box('x', C1, 180, 612, 'AWS keeps the state, so there is no state file to store or lock', ['only Resources is required, the other sections are optional'], 'none'),
    ],
    arrows: [{ from: 't', to: 'c', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'c', to: 's', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'You write a template. CloudFormation reads it and builds the resources as one stack.',
  },
  {
    h: 270,
    line: '!Ref Vpc, !GetAtt Bucket.Arn',
    result: { text: 'references set the order', tone: 'ok' },
    cards: [
      box('v', C1, 60, W, 'Vpc', ['created first'], 'ok'),
      box('b', C2, 60, W, 'Subnet', ['uses !Ref Vpc,', 'so it waits'], 'new'),
      box('d', C3, 60, W, 'Database', ['uses !Ref Subnet,', 'so it waits'], 'new'),
      box('q', C1, 170, W, 'Queue', ['no link to the rest'], 'ok'),
      box('x', C2, 170, 378, 'independent resources are created at the same time', ['use DependsOn only when no reference exists'], 'none'),
    ],
    arrows: [{ from: 'v', to: 'b', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'b', to: 'd', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'When one resource points to another with !Ref or !GetAtt, CloudFormation builds them in that order. The rest run in parallel.',
  },
  {
    h: 250,
    line: 'logical id and physical id',
    result: { text: 'the name in the file is not the real name', tone: 'warn' },
    cards: [
      box('l', C1, 70, W, 'logical id', ['StatementsBucket', 'the name in the file'], 'none'),
      box('p', C2, 70, W, 'physical id', ['payments-statements-', '7f3a, the real bucket'], 'ok'),
      box('o', C3, 70, W, 'output', ['BucketName shows', 'the real name'], 'new'),
      box('x', C1, 180, 612, 'do not hard-code the name: a replacement needs the new resource to exist first', ['let CloudFormation generate the name, or add a suffix'], 'warn'),
    ],
    arrows: [{ from: 'l', to: 'p', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'p', to: 'o', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'The logical id is the name in the template. The physical id is the real resource. A fixed name makes replacements fail.',
  },
];

/* ---------- change sets ---------- */
const changeFrames = [
  {
    h: 250,
    line: 'aws cloudformation create-change-set',
    result: { text: 'a preview, nothing has changed', tone: 'ok' },
    cards: [
      box('n', C1, 70, W, 'new template', ['the version you', 'want to deploy'], 'new'),
      box('s', C2, 70, W, 'running stack', ['what exists now'], 'ok'),
      box('c', C3, 70, W, 'change set', ['add, modify,', 'replace, remove'], 'warn'),
      box('x', C1, 180, 612, 'read the change set before you execute it', ['it is the same idea as terraform plan'], 'none'),
    ],
    arrows: [{ from: 'n', to: 'c', fs: 'b', ts: 'b', tone: 'warn' }, { from: 's', to: 'c', fs: 'r', ts: 'l', tone: 'warn' }],
    note: 'A change set compares the new template with the running stack and lists the changes. It changes nothing.',
  },
  {
    h: 270,
    line: 'Replacement: True',
    result: { text: 'a new database, the old data stays behind', tone: 'bad' },
    cards: [
      box('o', C1, 60, W, 'old database', ['has the data'], 'ok'),
      box('n', C2, 60, W, 'new database', ['created empty'], 'bad'),
      box('d', C3, 60, W, 'old one deleted', ['in the clean-up step'], 'bad'),
      box('x', C1, 170, 612, 'some property changes replace the resource: check the Replacement column', ['set UpdateReplacePolicy to Snapshot or Retain, so the old data is kept'], 'warn'),
    ],
    arrows: [{ from: 'o', to: 'n', fs: 'r', ts: 'l', tone: 'bad' }, { from: 'n', to: 'd', fs: 'r', ts: 'l', tone: 'bad' }],
    note: 'A replacement creates a new resource and then deletes the old one. For a database this means a new empty database.',
  },
  {
    h: 250,
    line: 'DeletionPolicy: Retain',
    result: { text: 'the data survives the stack', tone: 'ok' },
    cards: [
      box('a', C1, 70, W, 'delete the stack', ['or remove the', 'resource'], 'warn'),
      box('p', C2, 70, W, 'DeletionPolicy', ['Retain or Snapshot'], 'new'),
      box('k', C3, 70, W, 'resource kept', ['it stays in the', 'account'], 'ok'),
      box('x', C1, 180, 612, 'set it on every database, bucket and key', ['a stack policy can also block updates to chosen resources'], 'none'),
    ],
    arrows: [{ from: 'a', to: 'p', fs: 'r', ts: 'l', tone: 'warn' }, { from: 'p', to: 'k', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'DeletionPolicy decides what happens when a resource is removed. Retain keeps it. Snapshot makes a backup first.',
  },
];

/* ---------- rollback and drift ---------- */
const rollbackFrames = [
  {
    h: 250,
    line: 'UPDATE_ROLLBACK_COMPLETE',
    result: { text: 'a failed update goes back by itself', tone: 'ok' },
    cards: [
      box('u', C1, 70, W, 'update fails', ['one resource', 'cannot change'], 'bad'),
      box('r', C2, 70, W, 'rollback', ['CloudFormation', 'undoes the update'], 'new'),
      box('g', C3, 70, W, 'last good state', ['the stack works', 'again'], 'ok'),
      box('x', C1, 180, 612, 'read the first failed event: the later events are only a result of it', ['a CloudWatch alarm can also trigger a rollback during the update'], 'none'),
    ],
    arrows: [{ from: 'u', to: 'r', fs: 'r', ts: 'l', tone: 'bad' }, { from: 'r', to: 'g', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'When an update fails, CloudFormation rolls back to the last good version. Rollback triggers add alarms to that check.',
  },
  {
    h: 270,
    line: 'UPDATE_ROLLBACK_FAILED',
    result: { text: 'stuck: fix the cause, continue the rollback', tone: 'bad' },
    cards: [
      box('m', C1, 60, W, 'manual change', ['someone deleted a', 'resource by hand'], 'bad'),
      box('f', C2, 60, W, 'rollback fails', ['it cannot restore', 'that resource'], 'bad'),
      box('c', C3, 60, W, 'continue rollback', ['after you fix it'], 'ok'),
      box('x', C1, 170, 612, 'recreate the resource or restore the permission, then continue the update rollback', ['if one resource cannot be fixed, you can skip it and repair it later'], 'warn'),
    ],
    arrows: [{ from: 'm', to: 'f', fs: 'r', ts: 'l', tone: 'bad' }, { from: 'f', to: 'c', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'The stack is stuck when the rollback itself cannot finish. Fix the cause, then continue the update rollback.',
  },
  {
    h: 250,
    line: 'detect-stack-drift',
    result: { text: 'DRIFTED: reported, not fixed', tone: 'warn' },
    cards: [
      box('c', C1, 70, W, 'console edit', ['a port opened by', 'hand'], 'bad'),
      box('d', C2, 70, W, 'drift detection', ['compares real and', 'expected'], 'new'),
      box('r', C3, 70, W, 'DRIFTED', ['shows the property', 'that differs'], 'warn'),
      box('x', C1, 180, 612, 'drift detection only reports. You fix it by hand or update the stack', ['run it on a schedule and limit console access to production'], 'none'),
    ],
    arrows: [{ from: 'c', to: 'd', fs: 'r', ts: 'l', tone: 'bad' }, { from: 'd', to: 'r', fs: 'r', ts: 'l', tone: 'warn' }],
    note: 'Drift means a real resource no longer matches the template. CloudFormation finds it and reports it.',
  },
];

/* ---------- many stacks and accounts ---------- */
const manyFrames = [
  {
    h: 270,
    line: 'AWS::CloudFormation::Stack',
    result: { text: 'a parent calls child stacks', tone: 'ok' },
    cards: [
      box('p', C2, 40, W, 'parent stack', ['one update runs', 'the whole tree'], 'new'),
      box('a', C1, 150, 140, 'queue', ['child stack'], 'ok'),
      box('b', 174, 150, 140, 'bucket', ['child stack'], 'ok'),
      box('c', 334, 150, 140, 'alarm', ['child stack'], 'ok'),
    ],
    arrows: [{ from: 'p', to: 'a', fs: 'b', ts: 't', tone: 'ok' }, { from: 'p', to: 'b', fs: 'b', ts: 't', tone: 'ok' }, { from: 'p', to: 'c', fs: 'b', ts: 't', tone: 'ok' }],
    note: 'Nested stacks reuse one pattern inside an application, and keep each template small.',
  },
  {
    h: 250,
    line: 'Export and !ImportValue',
    result: { text: 'the export is locked while it is used', tone: 'warn' },
    cards: [
      box('n', C1, 70, W, 'network stack', ['exports VpcId'], 'new'),
      box('e', C2, 70, W, 'export', ['network-VpcId'], 'warn'),
      box('a', C3, 70, W, 'app stack', ['imports it with', '!ImportValue'], 'ok'),
      box('x', C1, 180, 612, 'you cannot change or delete an export while another stack uses it', ['Parameter Store gives a looser link between stacks'], 'none'),
    ],
    arrows: [{ from: 'n', to: 'e', fs: 'r', ts: 'l', tone: 'warn' }, { from: 'e', to: 'a', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'Exports share a value between stacks, and tie them together. Use them for very stable values.',
  },
  {
    h: 270,
    line: 'StackSet: security baseline',
    result: { text: 'one template, every account', tone: 'ok' },
    cards: [
      box('s', C2, 40, W, 'StackSet', ['trail, roles,', 'alarms'], 'new'),
      box('d', C1, 150, 140, 'dev account', ['stack instance'], 'ok'),
      box('p', 174, 150, 140, 'prod account', ['stack instance'], 'ok'),
      box('n', 334, 150, 140, 'new account', ['added by itself'], 'new'),
    ],
    arrows: [{ from: 's', to: 'd', fs: 'b', ts: 't', tone: 'ok' }, { from: 's', to: 'p', fs: 'b', ts: 't', tone: 'ok' }, { from: 's', to: 'n', fs: 'b', ts: 't', tone: 'ok' }],
    note: 'A StackSet deploys one template to many accounts and regions. With AWS Organizations, new accounts get it automatically.',
  },
];

export const CLOUDFORMATION_SCENES = [
  { id: 'stack', label: 'Template to stack', title: 'A template becomes a stack', stage: BoardStage, frames: stackFrames },
  { id: 'changeset', label: 'Change sets', title: 'Preview an update before it runs', stage: BoardStage, frames: changeFrames },
  { id: 'rollback', label: 'Rollback and drift', title: 'When an update fails, or reality changes', stage: BoardStage, frames: rollbackFrames },
  { id: 'many', label: 'Many stacks', title: 'Nested stacks, exports and StackSets', stage: BoardStage, frames: manyFrames },
];
