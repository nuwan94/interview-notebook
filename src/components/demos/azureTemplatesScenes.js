// Frame data for the "Azure ARM templates and Bicep" walk-through, drawn by BoardStage.

import { BoardStage } from './BoardStage.jsx';

const box = (id, x, y, w, title, lines, tone = 'none', o = {}) => ({ id, x, y, w, title, lines, mono: true, tone, ...o });
const C1 = 14, C2 = 230, C3 = 446, W = 180;

/* ---------- from Bicep to a deployment ---------- */
const bicepFrames = [
  {
    h: 250,
    line: 'main.bicep',
    result: { text: 'you write Bicep, ARM runs JSON', tone: 'ok' },
    cards: [
      box('b', C1, 70, W, 'main.bicep', ['readable code with', 'params and modules'], 'new'),
      box('j', C2, 70, W, 'ARM template', ['the JSON that', 'Bicep compiles to'], 'ok'),
      box('a', C3, 70, W, 'Resource Manager', ['creates the', 'resources'], 'ok'),
      box('x', C1, 180, 612, 'Bicep is not a new service: it is a better way to write the same template', ['az bicep build shows the JSON that ARM will run'], 'none'),
    ],
    arrows: [{ from: 'b', to: 'j', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'j', to: 'a', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'A Bicep file compiles to an ARM template. Azure Resource Manager only ever sees the JSON.',
  },
  {
    h: 270,
    line: 'storage.id',
    result: { text: 'a reference makes the order', tone: 'ok' },
    cards: [
      box('s', C1, 60, W, 'storage account', ['created first'], 'ok'),
      box('c', C2, 60, W, 'blob container', ['parent: blobs,', 'so it waits'], 'new'),
      box('r', C3, 60, W, 'role assignment', ['uses storage.id,', 'so it waits'], 'new'),
      box('x', C1, 170, 612, 'Bicep finds dependencies from references, so you rarely write dependsOn', ['independent resources are deployed at the same time'], 'none'),
    ],
    arrows: [{ from: 's', to: 'c', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'c', to: 'r', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'When one resource uses a property of another, Bicep makes the first one wait. This is an implicit dependency.',
  },
  {
    h: 250,
    line: "module app 'modules/app.bicep'",
    result: { text: 'a module is like a function', tone: 'ok' },
    cards: [
      box('m', C1, 70, W, 'main.bicep', ['calls the module', 'with params'], 'none'),
      box('o', C2, 70, W, 'app module', ['a Bicep file with', 'params and outputs'], 'new'),
      box('d', C3, 70, W, 'nested deployment', ['one for each call'], 'ok'),
      box('x', C1, 180, 612, 'share modules in a Bicep registry (br:) or publish a template spec', ['pin the version you use, as you pin a dependency'], 'none'),
    ],
    arrows: [{ from: 'm', to: 'o', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'o', to: 'd', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'A module is a Bicep file that another file calls. Each call becomes a nested deployment.',
  },
];

/* ---------- what-if ---------- */
const whatIfFrames = [
  {
    h: 250,
    line: 'az deployment group what-if',
    result: { text: 'a preview, nothing has changed', tone: 'ok' },
    cards: [
      box('t', C1, 70, W, 'template', ['what you want'], 'new'),
      box('r', C2, 70, W, 'real resources', ['what exists now'], 'ok'),
      box('w', C3, 70, W, 'what-if result', ['Create, Modify,', 'Delete, NoChange'], 'warn'),
      box('x', C1, 180, 612, 'read it before production: it is the same job as a change set or a plan', ['it is a strong hint, not a perfect prediction'], 'none'),
    ],
    arrows: [{ from: 't', to: 'w', fs: 'b', ts: 'b', tone: 'warn' }, { from: 'r', to: 'w', fs: 'r', ts: 'l', tone: 'warn' }],
    note: 'what-if compares the template with the real resources and lists what a deployment would do.',
  },
  {
    h: 250,
    line: '--parameters prod.bicepparam',
    result: { text: 'one file for each environment', tone: 'ok' },
    cards: [
      box('b', C1, 70, W, 'main.bicep', ['the same code'], 'new'),
      box('p', C2, 70, W, 'prod.bicepparam', ['values for prod:', 'size, region'], 'ok'),
      box('d', C3, 70, W, 'deployment', ['to the prod', 'resource group'], 'ok'),
      box('x', C1, 180, 612, 'the same template builds dev, stage and prod with different parameters', ['mark secrets with @secure(), and keep them out of the files'], 'none'),
    ],
    arrows: [{ from: 'b', to: 'p', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'p', to: 'd', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'Keep one parameter file for each environment. The code stays the same.',
  },
  {
    h: 250,
    line: 'getSecret("db-password")',
    result: { text: 'the secret never enters the file', tone: 'ok' },
    cards: [
      box('k', C1, 70, W, 'Key Vault', ['holds the secret'], 'ok'),
      box('g', C2, 70, W, 'getSecret()', ['read at deployment', 'time'], 'new'),
      box('m', C3, 70, W, 'secure parameter', ['not shown in the', 'history'], 'ok'),
      box('x', C1, 180, 612, 'better still: a managed identity means the service has no password at all', ['never put a secret in an output or a parameter file'], 'none'),
    ],
    arrows: [{ from: 'k', to: 'g', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'g', to: 'm', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'The secret goes straight from Key Vault to the deployment. It is not in the template or the parameter file.',
  },
];

/* ---------- modes and scopes ---------- */
const modeFrames = [
  {
    h: 270,
    line: 'tenant > management group > subscription > resource group',
    result: { text: 'a deployment targets one scope', tone: 'ok' },
    cards: [
      box('t', C1, 50, W, 'management group', ['policy for many', 'subscriptions'], 'new'),
      box('s', C2, 50, W, 'subscription', ['billing and access', 'boundary'], 'ok'),
      box('r', C3, 50, W, 'resource group', ['the usual target'], 'ok'),
      box('x', C1, 170, 612, 'set targetScope in Bicep. The default is the resource group', ['a module can set scope to deploy into another group'], 'none'),
    ],
    arrows: [{ from: 't', to: 's', fs: 'r', ts: 'l', tone: 'ok' }, { from: 's', to: 'r', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'Resources live in a hierarchy. A deployment targets one level of it. Most target a resource group.',
  },
  {
    h: 270,
    line: 'mode: Incremental',
    result: { text: 'other resources are left alone', tone: 'ok' },
    cards: [
      box('t', C1, 60, W, 'template', ['storage, vault'], 'new'),
      box('g', C2, 60, W, 'resource group', ['storage, vault,', 'and an old VM'], 'ok'),
      box('v', C3, 60, W, 'old VM', ['stays, it is not', 'in the template'], 'ok'),
      box('x', C1, 170, 612, 'incremental is the default: it creates and updates, and never deletes', ['to remove a resource, delete it on purpose or use a deployment stack'], 'none'),
    ],
    arrows: [{ from: 't', to: 'g', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'Incremental mode creates and updates what the template lists. Other resources in the group are not touched.',
  },
  {
    h: 270,
    line: 'mode: Complete',
    result: { text: 'the old VM is deleted', tone: 'bad' },
    cards: [
      box('t', C1, 60, W, 'template', ['storage, vault'], 'new'),
      box('g', C2, 60, W, 'resource group', ['made to match the', 'template'], 'warn'),
      box('v', C3, 60, W, 'old VM', ['deleted, it is not', 'in the template'], 'bad'),
      box('x', C1, 170, 612, 'a resource missing from the file is a resource deleted in Azure', ['use complete mode only for a group the template fully owns'], 'warn'),
    ],
    arrows: [{ from: 't', to: 'g', fs: 'r', ts: 'l', tone: 'warn' }, { from: 'g', to: 'v', fs: 'r', ts: 'l', tone: 'bad' }],
    note: 'Complete mode deletes resources that the template does not mention. Read the what-if first.',
  },
];

/* ---------- the pipeline ---------- */
const pipelineFrames = [
  {
    h: 250,
    line: 'pull request',
    result: { text: 'lint, scan and what-if are posted', tone: 'ok' },
    cards: [
      box('p', C1, 70, W, 'pull request', ['a change to the', 'Bicep files'], 'none'),
      box('k', C2, 70, W, 'checks', ['bicep lint,', 'policy scan'], 'new'),
      box('w', C3, 70, W, 'what-if', ['shows the changes', 'for review'], 'warn'),
      box('x', C1, 180, 612, 'reviewers read the what-if, not only the code', ['the preview is the real effect of the change'], 'none'),
    ],
    arrows: [{ from: 'p', to: 'k', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'k', to: 'w', fs: 'r', ts: 'l', tone: 'warn' }],
    note: 'On every pull request the pipeline lints, scans and runs what-if. It posts the result for review.',
  },
  {
    h: 250,
    line: 'azure/login with OIDC',
    result: { text: 'a short-lived token, no stored secret', tone: 'ok' },
    cards: [
      box('c', C1, 70, W, 'CI job', ['asks for a signed', 'token'], 'none'),
      box('f', C2, 70, W, 'federated credential', ['trusts one repo', 'and branch'], 'new'),
      box('a', C3, 70, W, 'Azure access', ['a small role on one', 'resource group'], 'ok'),
      box('x', C1, 180, 612, 'workload identity federation replaces the client secret', ['give the identity the smallest role on the smallest scope'], 'none'),
    ],
    arrows: [{ from: 'c', to: 'f', fs: 'r', ts: 'l', tone: 'ok' }, { from: 'f', to: 'a', fs: 'r', ts: 'l', tone: 'ok' }],
    note: 'The pipeline signs in with a token that expires. No long-lived secret is stored in the CI system.',
  },
  {
    h: 270,
    line: 'az stack group create',
    result: { text: 'the stack owns what it created', tone: 'ok' },
    cards: [
      box('d', C1, 60, W, 'deployment stack', ['remembers its', 'resources'], 'new'),
      box('u', C2, 60, W, 'removed from file', ['deleted or detached,', 'you choose'], 'warn'),
      box('n', C3, 60, W, 'deny settings', ['block edits in the', 'portal'], 'ok'),
      box('x', C1, 170, 612, 'a deployment stack gives a life cycle like a CloudFormation stack', ['use it for baselines that must not be changed by hand'], 'none'),
    ],
    arrows: [{ from: 'd', to: 'u', fs: 'r', ts: 'l', tone: 'warn' }, { from: 'd', to: 'n', fs: 'b', ts: 'b', tone: 'ok' }],
    note: 'A deployment stack tracks the resources it created, cleans up what you drop, and can deny manual edits.',
  },
];

export const AZURE_TEMPLATE_SCENES = [
  { id: 'bicep', label: 'Bicep to ARM', title: 'Write Bicep, ARM runs the JSON', stage: BoardStage, frames: bicepFrames },
  { id: 'whatif', label: 'What-if and secrets', title: 'Preview first, keep secrets out', stage: BoardStage, frames: whatIfFrames },
  { id: 'modes', label: 'Scopes and modes', title: 'Where it deploys and what it deletes', stage: BoardStage, frames: modeFrames },
  { id: 'pipeline', label: 'In a pipeline', title: 'Review the what-if, sign in without a secret', stage: BoardStage, frames: pipelineFrames },
];
