// Frame data for the "Cloud basics" walk-through. Every scene is drawn by CtStage: who manages which layer as
// stacks, regions and zones as a grid, and scaling as bars against a target.

import { CtStage } from './CtStage.jsx';

const L = (id, text, tone, tag, more = {}) => ({ id, text, tone, tag, ...more });
const YOU = (id, text) => L(id, text, 'new', 'you');
const PROV = (id, text) => L(id, text, 'none', 'provider');

export const CLOUD_SCENES = [
  {
    id: 'models',
    label: 'Service models',
    title: 'Who manages what',
    stage: CtStage,
    frames: [
      {
        view: 'layers',
        line: 'IaaS: rent a virtual machine (EC2)',
        result: { text: 'you manage everything above the hardware', tone: 'warn' },
        note: 'With infrastructure as a service (IaaS), you rent a virtual machine, for example an EC2 instance. The provider runs the hardware and the virtualisation. You install and patch the operating system and the runtime, and you deploy your own code.',
        stacks: [{ id: 'iaas', order: 'down', title: 'IaaS', sub: 'top = what you manage', layers: [YOU('c', 'your code'), YOU('r', 'runtime'), YOU('o', 'operating system, patches'), PROV('v', 'virtualisation'), PROV('h', 'hardware')] }],
      },
      {
        view: 'layers',
        line: 'PaaS: upload the application (Elastic Beanstalk, App Service)',
        result: { text: 'you manage the code and its settings', tone: 'ok' },
        note: 'With platform as a service (PaaS), for example Elastic Beanstalk or Azure App Service, you upload the application. The provider manages the operating system, the runtime, the patching and the scaling. You keep control of the code and its settings.',
        stacks: [{ id: 'paas', order: 'down', title: 'PaaS', sub: 'top = what you manage', layers: [YOU('c', 'your code and settings'), PROV('p', 'runtime, scaling, patching'), PROV('o', 'operating system'), PROV('h', 'hardware')] }],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'FaaS: a function runs when an event arrives (Lambda)',
        result: { text: 'scales to zero, billed per call', tone: 'ok' },
        note: 'Serverless goes further. A function such as AWS Lambda runs only when an event arrives. It scales to zero when it is idle, and you pay per call and per millisecond. You write the function. Everything below it, including the servers, is the job of the provider.',
        regions: [{ id: 'p', title: 'Run by the provider', c: 1, r: 0, cw: 2, rh: 1 }],
        cards: [
          { id: 'e', c: 0, r: 0, kind: 'user', title: 'Event', sub: ['HTTP call or', 'a message'], tone: 'none' },
          { id: 'f', c: 1, r: 0, kind: 'box', title: 'Function', sub: ['runs only', 'when called'], tone: 'new', badge: 'you write it' },
          { id: 'd', c: 2, r: 0, kind: 'vol', title: 'Database', sub: ['for example', 'DynamoDB'], tone: 'ok' },
        ],
        links: [
          { from: 'e', to: 'f', label: 'invokes', tone: 'ok' },
          { from: 'f', to: 'd', label: 'reads, writes', tone: 'ok' },
        ],
      },
      {
        view: 'layers',
        line: 'SaaS: a finished application',
        result: { text: 'you still own your data and who may use it', tone: 'warn' },
        note: 'With software as a service (SaaS), the provider runs the whole application. You only use it and configure it. Email, a CRM and an HR system are typical examples. You still own your data and the access you give to people.',
        stacks: [{ id: 'saas', order: 'down', title: 'SaaS', sub: 'top = what you manage', layers: [YOU('d', 'your data'), YOU('u', 'users and access'), PROV('a', 'the whole application'), PROV('h', 'everything below it')] }],
      },
    ],
  },
  {
    id: 'regions',
    label: 'Regions and zones',
    title: 'Surviving failures',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 2,
        gap: 80,
        line: 'ap-southeast-1',
        result: { text: 'a region holds several zones', tone: 'ok' },
        note: 'A region is a geographic area, for example Singapore (ap-southeast-1). Inside it there are several availability zones. They are separate data centres, each with its own power, cooling and network. They are close enough to talk to each other with low latency.',
        regions: [{ id: 'r', title: 'Region: Singapore', c: 0, r: 0, cw: 2, rh: 1 }],
        cards: [
          { id: 'a', c: 0, r: 0, kind: 'box', title: 'Zone A', sub: ['own data centre', 'power, cooling, network'], tone: 'ok' },
          { id: 'b', c: 1, r: 0, kind: 'box', title: 'Zone B', sub: ['own data centre', 'power, cooling, network'], tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 60,
        line: 'a load balancer across two zones',
        result: { text: 'multi-AZ: a copy of everything', tone: 'ok' },
        note: 'A highly available service runs in at least two zones. A load balancer spreads the requests over both. The database has a primary in zone A and a standby in zone B, which is kept in step synchronously. This is called multi-AZ.',
        regions: [
          { id: 'za', title: 'Zone A', c: 1, r: 0, cw: 2, rh: 1 },
          { id: 'zb', title: 'Zone B', c: 1, r: 1, cw: 2, rh: 1 },
        ],
        cards: [
          { id: 'lb', c: 0, r: 0, kind: 'box', title: 'Load balancer', sub: ['spreads requests'], tone: 'new' },
          { id: 'aa', c: 1, r: 0, kind: 'box', title: 'App', sub: ['zone A'], tone: 'ok' },
          { id: 'da', c: 2, r: 0, kind: 'vol', title: 'Primary DB', sub: ['zone A'], tone: 'ok' },
          { id: 'ab', c: 1, r: 1, kind: 'box', title: 'App', sub: ['zone B'], tone: 'ok' },
          { id: 'db', c: 2, r: 1, kind: 'vol', title: 'Standby DB', sub: ['zone B'], tone: 'ok' },
        ],
        links: [
          { from: 'lb', to: 'aa', label: 'half', tone: 'ok' },
          { from: 'lb', to: 'ab', label: 'half', tone: 'ok' },
          { from: 'da', to: 'db', label: 'sync copy', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 60,
        line: 'zone A loses power',
        result: { text: 'zone B carries on', tone: 'warn' },
        note: 'Zone A loses power. The load balancer stops sending requests there and uses zone B. The standby database is promoted to primary, usually within a minute or two. Users see a short delay at worst, and nobody is paged at night.',
        regions: [
          { id: 'za', title: 'Zone A: down', c: 1, r: 0, cw: 2, rh: 1 },
          { id: 'zb', title: 'Zone B', c: 1, r: 1, cw: 2, rh: 1 },
        ],
        cards: [
          { id: 'lb', c: 0, r: 0, kind: 'box', title: 'Load balancer', sub: ['uses only zone B'], tone: 'warn' },
          { id: 'aa', c: 1, r: 0, kind: 'box', title: 'App', sub: ['down'], tone: 'bad', off: true },
          { id: 'da', c: 2, r: 0, kind: 'vol', title: 'Primary DB', sub: ['down'], tone: 'bad', off: true },
          { id: 'ab', c: 1, r: 1, kind: 'box', title: 'App', sub: ['all traffic'], tone: 'ok' },
          { id: 'db', c: 2, r: 1, kind: 'vol', title: 'New primary', sub: ['promoted'], tone: 'ok', badge: 'failover' },
        ],
        links: [
          { from: 'lb', to: 'aa', label: 'health check fails', tone: 'bad', dashed: true },
          { from: 'lb', to: 'ab', label: 'all traffic', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'disaster recovery in a second region',
        result: { text: 'rarer, costlier, sometimes required', tone: 'warn' },
        note: 'Losing a whole region is rare, but it can happen, and some rules require a plan for it. A second region holds replicated data and a smaller, or switched-off, copy of the system. DNS failover moves the users there. This is disaster recovery, and it costs more.',
        regions: [],
        cards: [
          { id: 'p', c: 0, r: 0, kind: 'box', title: 'Primary region', sub: ['unavailable'], tone: 'bad' },
          { id: 'd', c: 1, r: 0, kind: 'box', title: 'DNS failover', sub: ['health-checked'], tone: 'warn' },
          { id: 's', c: 2, r: 0, kind: 'box', title: 'Second region', sub: ['replicated data', 'warm copy'], tone: 'ok' },
        ],
        links: [
          { from: 'd', to: 'p', label: 'health check fails', tone: 'bad', dashed: true },
          { from: 'd', to: 's', label: 'routes users', tone: 'ok' },
        ],
      },
    ],
  },
  {
    id: 'scaling',
    label: 'Elasticity',
    title: 'Pay for what the load needs',
    stage: CtStage,
    frames: [
      {
        view: 'bars',
        line: 'target tracking: keep average CPU at 70%',
        result: { text: 'a normal day: 2 instances', tone: 'ok' },
        note: 'In a normal period, two instances handle the traffic behind a load balancer. An auto scaling group keeps that number, replaces an instance that fails, and watches a metric such as the average CPU.',
        bars: [
          { id: 'cpu', title: 'Average CPU', sub: 'the metric', total: 100, unit: ' %', segs: [{ value: 45, text: '45%', tone: 'ok' }], limit: { at: 70, text: 'target 70%', tone: 'warn' } },
          { id: 'n', title: 'Instances', sub: 'minimum 2, maximum 8', total: 8, unit: '', segs: [{ value: 2, text: '2 running', tone: 'ok' }] },
        ],
      },
      {
        view: 'bars',
        line: 'salary day: traffic triples',
        result: { text: 'scale out: more machines, not a bigger one', tone: 'warn' },
        note: 'Salary day arrives and the traffic triples. The CPU passes the 70 percent target, so the scaling policy adds instances. This is scaling out, which means more machines and not a bigger one. It works well when the app is stateless.',
        bars: [
          { id: 'cpu', title: 'Average CPU', sub: 'above the target', total: 100, unit: ' %', segs: [{ value: 85, text: '85%', tone: 'bad' }], limit: { at: 70, text: 'target 70%', tone: 'bad' } },
          { id: 'n', title: 'Instances', sub: 'growing to 6', total: 8, unit: '', segs: [{ value: 2, text: '2 running', tone: 'ok' }, { value: 4, text: '4 added', tone: 'new' }] },
        ],
      },
      {
        view: 'bars',
        line: 'the peak is over',
        result: { text: 'you paid for hours, not for the month', tone: 'ok' },
        note: 'When the peak is over, the group removes the extra instances after a cool-down period. You paid for six instances for a few hours, not for the whole month. Elasticity is the ability to grow and shrink with the load, and it is a main reason for using the cloud.',
        bars: [
          { id: 'cpu', title: 'Average CPU', sub: 'below the target', total: 100, unit: ' %', segs: [{ value: 30, text: '30%', tone: 'ok' }], limit: { at: 70, text: 'target 70%', tone: 'warn' } },
          { id: 'n', title: 'Instances', sub: 'scaled in', total: 8, unit: '', segs: [{ value: 2, text: 'back to 2', tone: 'ok' }] },
        ],
      },
    ],
  },
  {
    id: 'responsibility',
    label: 'Shared responsibility',
    title: 'Security of the cloud and in the cloud',
    stage: CtStage,
    frames: [
      {
        view: 'layers',
        line: 'security OF the cloud   vs   security IN the cloud',
        result: { text: 'two owners, two lists', tone: 'ok' },
        note: 'Security is split. The provider is responsible for the security of the cloud: the buildings, the hardware, the network and the virtualisation layer. The customer is responsible for security in the cloud: identities, data, configuration, and patching what runs on a virtual machine.',
        stacks: [
          { id: 'prov', order: 'down', title: 'Cloud provider', sub: 'security OF the cloud', tone: 'ok', layers: [L('a', 'buildings', 'ok'), L('b', 'hardware', 'ok'), L('c', 'network', 'ok'), L('d', 'hypervisor', 'ok')] },
          { id: 'you', order: 'down', title: 'Your team', sub: 'security IN the cloud', tone: 'warn', layers: [L('e', 'identities and access', 'warn'), L('f', 'your data', 'warn'), L('g', 'settings', 'warn'), L('h', 'guest OS patches (IaaS)', 'warn')] },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'block public access: OFF',
        result: { text: 'a misconfiguration, not a break-in', tone: 'bad' },
        note: 'Most cloud breaches come from the customer side. A storage bucket with public access exposes customer files, even though the data centre of the provider was perfectly secure. A misconfiguration is the biggest cloud risk.',
        regions: [],
        cards: [
          { id: 'i', c: 0, r: 0, kind: 'user', title: 'Internet', sub: ['anyone can read'], tone: 'bad' },
          { id: 'p', c: 1, r: 0, kind: 'box', title: 'Public access', sub: ['switched on', 'by mistake'], tone: 'bad' },
          { id: 'b', c: 2, r: 0, kind: 'vol', title: 'Storage bucket', sub: ['customer', 'statements'], tone: 'bad' },
        ],
        links: [
          { from: 'i', to: 'p', label: 'reads', tone: 'bad' },
          { from: 'p', to: 'b', label: 'opens', tone: 'bad' },
        ],
      },
      {
        view: 'grid',
        cols: 4,
        gap: 40,
        line: 'least privilege',
        result: { text: 'private, encrypted, read one bucket only', tone: 'ok' },
        note: 'Least privilege fixes it. The service has an IAM role with a policy that allows only what it needs, for example reading one bucket. Public access is blocked at the account level, and the access is logged and audited.',
        regions: [],
        cards: [
          { id: 's', c: 0, r: 0, kind: 'box', title: 'Payments service', sub: ['assumes a role'], tone: 'none' },
          { id: 'r', c: 1, r: 0, kind: 'box', title: 'IAM role', sub: ['no stored', 'password'], tone: 'new' },
          { id: 'o', c: 2, r: 0, kind: 'file', title: 'Policy', sub: ['read one', 'bucket only'], tone: 'ok' },
          { id: 'b', c: 3, r: 0, kind: 'vol', title: 'Bucket', sub: ['private,', 'encrypted'], tone: 'ok' },
        ],
        links: [
          { from: 's', to: 'r', label: 'assumes', tone: 'ok' },
          { from: 'r', to: 'o', label: 'has', tone: 'ok' },
          { from: 'o', to: 'b', label: 'allows read', tone: 'ok' },
        ],
      },
    ],
  },
];
