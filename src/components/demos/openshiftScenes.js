// Frame data for the OpenShift walk-through. Every scene is drawn by CtStage: the platform as a growing stack of
// layers, and builds, routes, security rules and Operators as a grid of cards.

import { CtStage } from './CtStage.jsx';

const L = (id, text, tone, tag, more = {}) => ({ id, text, tone, tag, ...more });

const CORE = [L('k', 'Kubernetes: API server, scheduler, etcd, kubelet', 'ok', 'core')];
const PLATFORM = [
  ...CORE,
  L('os', 'Red Hat CoreOS nodes, managed by the cluster', 'new'),
  L('reg', 'integrated image registry', 'new'),
  L('rt', 'router for outside traffic', 'new'),
  L('con', 'web console', 'new'),
];
const MORE = [
  ...PLATFORM,
  L('sec', 'secure defaults: projects, SCC, OAuth, RBAC', 'new'),
  L('bld', 'builds: Source-to-Image, ImageStreams', 'new'),
  L('op', 'Operators install and upgrade software', 'new'),
];

export const OPENSHIFT_SCENES = [
  {
    id: 'platform',
    label: 'OpenShift on Kubernetes',
    title: 'OpenShift is Kubernetes plus the parts a company would otherwise put together itself',
    stage: CtStage,
    frames: [
      {
        view: 'layers',
        line: 'OpenShift = Kubernetes + …',
        result: { text: 'your Kubernetes objects work unchanged', tone: 'ok' },
        note: 'At the centre is plain Kubernetes. The control plane has the API server, the scheduler, the controllers and etcd. The workers run the kubelet. Your Deployments, Services, ConfigMaps and Secrets work unchanged.',
        stacks: [{ id: 'os', title: 'OpenShift cluster', sub: 'built from the bottom up', order: 'down', layers: [...CORE].reverse() }],
      },
      {
        view: 'layers',
        line: 'OpenShift = Kubernetes + platform parts',
        result: { text: 'the pieces around the core', tone: 'new' },
        note: 'OpenShift adds a hardened operating system, Red Hat CoreOS, which the cluster manages. It also adds an integrated image registry, a router for outside traffic, and a web console for developers and administrators.',
        stacks: [{ id: 'os', title: 'OpenShift cluster', sub: 'built from the bottom up', order: 'up', layers: PLATFORM }],
        focus: ['os/os', 'os/reg', 'os/rt', 'os/con'],
      },
      {
        view: 'layers',
        line: 'OpenShift = Kubernetes + secure defaults + builds + Operators',
        result: { text: 'safe and ready to build on', tone: 'new' },
        note: 'It also adds security by default: projects, Security Context Constraints, an OAuth server and RBAC. It adds build tools: Source-to-Image, BuildConfigs and ImageStreams. And it adds Operators, which install and upgrade both the platform and extra software.',
        stacks: [{ id: 'os', title: 'OpenShift cluster', sub: 'built from the bottom up', order: 'up', layers: MORE }],
        focus: ['os/sec', 'os/bld', 'os/op'],
      },
      {
        view: 'layers',
        line: 'OperatorHub: install what you need',
        result: { text: 'optional services on top', tone: 'ok' },
        note: 'On top sit optional services. OpenShift Pipelines (Tekton) does CI. OpenShift GitOps (Argo CD) does delivery. There is also Service Mesh (Istio), Serverless (Knative) and monitoring with Prometheus. Each one is installed as an Operator from OperatorHub.',
        stacks: [
          { id: 'base', title: 'The platform', sub: 'Kubernetes + OpenShift parts', tone: 'ok', layers: [L('b1', 'Kubernetes core', 'ok'), L('b2', 'registry, router, console', 'new')] },
          {
            id: 'opt',
            title: 'Optional, from OperatorHub',
            tone: 'new',
            order: 'down',
            layers: [L('o1', 'Pipelines (Tekton)', 'ok', 'CI'), L('o2', 'GitOps (Argo CD)', 'ok', 'delivery'), L('o3', 'Service Mesh (Istio)', 'ok'), L('o4', 'Serverless (Knative)', 'ok'), L('o5', 'Monitoring (Prometheus)', 'ok')],
          },
        ],
      },
    ],
  },
  {
    id: 's2i',
    label: 'Build and deploy',
    title: 'From Git to a running pod: Source-to-Image, ImageStream and the deployment trigger',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'oc new-app java:17~https://git/payments-service',
        result: { text: 'a BuildConfig describes the build', tone: 'ok' },
        note: 'A BuildConfig describes how to build: the Git URL, a builder image, such as a Java 17 builder, and the name of the output image. The command oc new-app, or the console, creates it for you. The strategy can be Source-to-Image, a Dockerfile (Docker strategy) or a pipeline.',
        regions: [],
        cards: [
          { id: 'git', c: 0, r: 0, kind: 'file', title: 'Git repository', sub: ['payments-service'], tone: 'new' },
          { id: 'bc', c: 1, r: 0, kind: 'file', title: 'BuildConfig', sub: ['strategy: S2I', 'builder: java17'], tone: 'ok' },
          { id: 'bi', c: 2, r: 0, kind: 'box', title: 'Builder image', sub: ['Java + build tools'], tone: 'ok' },
        ],
        links: [
          { from: 'git', to: 'bc', label: 'source', tone: 'new' },
          { from: 'bc', to: 'bi', label: 'uses', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'oc start-build payments',
        result: { text: 'your source becomes an image', tone: 'ok' },
        note: 'A build runs in a pod. Source-to-Image puts your source into the builder image, runs the build (Maven for Java), and saves the result as a new application image. The developer never writes a Dockerfile.',
        regions: [],
        cards: [
          { id: 'pod', c: 0, r: 0, kind: 'box', title: 'Build pod', sub: ['clone, mvn package'], tone: 'new', badge: 'build' },
          { id: 'img', c: 1, r: 0, kind: 'box', title: 'App image', sub: ['payments:latest'], tone: 'ok' },
          { id: 'reg', c: 2, r: 0, kind: 'vol', title: 'Registry', sub: ['integrated'], tone: 'ok' },
        ],
        links: [
          { from: 'pod', to: 'img', label: 'commits', tone: 'ok' },
          { from: 'img', to: 'reg', label: 'pushed', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'ImageStream tag changes',
        result: { text: 'a new image starts a rollout', tone: 'ok' },
        note: 'The image is recorded in an ImageStream. It is a pointer that tracks tags and their digests. A Deployment can watch it. When the tag in the ImageStream changes, the trigger starts a rolling update with the new image.',
        regions: [],
        cards: [
          { id: 'is', c: 0, r: 0, kind: 'file', title: 'ImageStream', sub: ['payments:latest', 'new digest'], tone: 'new' },
          { id: 'dep', c: 1, r: 0, kind: 'file', title: 'Deployment', sub: ['image trigger'], tone: 'ok' },
          { id: 'pods', c: 2, r: 0, kind: 'box', title: 'New pods', sub: ['rolling update'], tone: 'ok', badge: 'rollout' },
        ],
        links: [
          { from: 'dep', to: 'is', label: 'watches', tone: 'new' },
          { from: 'dep', to: 'pods', label: 'rolls out', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'oc expose svc/payments',
        result: { text: 'reachable by a host name with TLS', tone: 'ok' },
        note: 'At the end you expose it. A Service load-balances the pods inside the cluster. A Route publishes a host name through the OpenShift router, with TLS. A pipeline can automate the whole flow, so nobody clicks or types oc by hand.',
        regions: [],
        cards: [
          { id: 'rt', c: 0, r: 0, kind: 'file', title: 'Route', sub: ['payments.apps', '.bank.example', 'edge TLS'], tone: 'new' },
          { id: 'svc', c: 1, r: 0, kind: 'box', title: 'Service', sub: ['load balances'], tone: 'ok' },
          { id: 'pods', c: 2, r: 0, kind: 'box', title: 'Pods', sub: ['3 replicas'], tone: 'ok' },
        ],
        links: [
          { from: 'rt', to: 'svc', label: 'to', tone: 'new' },
          { from: 'svc', to: 'pods', label: 'sends', tone: 'ok' },
        ],
      },
    ],
  },
  {
    id: 'routes',
    label: 'Routes and the router',
    title: 'A Route publishes a Service to the outside world through the OpenShift router',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'https://payments.apps.bank.example',
        result: { text: 'wildcard DNS leads to the router', tone: 'ok' },
        note: 'Outside clients look up a wildcard DNS name such as *.apps.bank.example. It points to the load balancer of the cluster. The load balancer sends the traffic to the router. The router is an Ingress Controller based on HAProxy, and it runs as pods in the cluster.',
        regions: [{ id: 'cl', title: 'OpenShift cluster', c: 2, r: 0, cw: 1, rh: 1 }],
        cards: [
          { id: 'cli', c: 0, r: 0, kind: 'user', title: 'Client', sub: ['payments.apps…'], tone: 'new' },
          { id: 'lb', c: 1, r: 0, kind: 'box', title: 'Load balancer', sub: ['wildcard DNS target'], tone: 'ok' },
          { id: 'rt', c: 2, r: 0, kind: 'box', title: 'Router', sub: ['HAProxy pods'], tone: 'ok' },
        ],
        links: [
          { from: 'cli', to: 'lb', label: 'HTTPS', tone: 'new' },
          { from: 'lb', to: 'rt', label: 'forwards', tone: 'ok' },
        ],
      },
      {
        view: 'layers',
        line: 'Route: host, path, TLS termination',
        result: { text: 'three ways to handle TLS', tone: 'ok' },
        note: 'The router reads the Host header, and the SNI for TLS, and finds the matching Route object. TLS can end at the router (edge), at the pod (passthrough), or at both (re-encrypt). Re-encrypt is the usual choice for sensitive traffic, because TLS protects both legs.',
        stacks: [
          {
            id: 'tls',
            order: 'down',
            title: 'Route TLS termination',
            sub: 'where TLS ends',
            tone: 'ok',
            layers: [L('e', 'edge', 'ok', 'router decrypts'), L('p', 'passthrough', 'warn', 'pod decrypts'), L('r', 're-encrypt', 'ok', 'both legs')],
          },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'Route: weights 90 / 10',
        result: { text: 'a simple canary or blue-green release', tone: 'ok' },
        note: 'The router sends the request straight to the pod endpoints of the Service. It does not use the virtual IP of the Service. It balances the load, and it can split traffic by weight between two Services. That gives you a simple blue-green or canary release.',
        regions: [],
        cards: [
          { id: 'rt', c: 0, r: 1, kind: 'file', title: 'Route payments', sub: ['90% v1', '10% v2'], tone: 'new' },
          { id: 'v1', c: 2, r: 0, kind: 'box', title: 'Service v1', sub: ['stable'], tone: 'ok' },
          { id: 'v2', c: 2, r: 2, kind: 'box', title: 'Service v2', sub: ['canary'], tone: 'warn' },
        ],
        links: [
          { from: 'rt', to: 'v1', label: '90%', tone: 'ok' },
          { from: 'rt', to: 'v2', label: '10%', tone: 'warn' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'routeSelector: internal / public',
        result: { text: 'one router for each kind of traffic', tone: 'ok' },
        note: 'Several Ingress Controllers can run side by side. They use route selectors, which are labels, to split the traffic. For example, one router serves internal applications and another serves internet-facing ones. Standard Kubernetes Ingress objects also work, and OpenShift turns them into routes.',
        regions: [],
        cards: [
          { id: 'pub', c: 0, r: 0, kind: 'box', title: 'Public router', sub: ['routeSelector:', 'public'], tone: 'ok' },
          { id: 'int', c: 0, r: 1, kind: 'box', title: 'Internal router', sub: ['routeSelector:', 'internal'], tone: 'ok' },
          { id: 'api', c: 2, r: 0, kind: 'file', title: 'Route payments-api', sub: ['label: public'], tone: 'new' },
          { id: 'adm', c: 2, r: 1, kind: 'file', title: 'Route admin-portal', sub: ['label: internal'], tone: 'new' },
        ],
        links: [
          { from: 'pub', to: 'api', label: 'serves', tone: 'ok' },
          { from: 'int', to: 'adm', label: 'serves', tone: 'ok' },
        ],
      },
    ],
  },
  {
    id: 'security',
    label: 'Security Context Constraints',
    title: 'Why an image that runs on plain Kubernetes may fail on OpenShift',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'USER root   EXPOSE 80',
        result: { text: 'blocked by the default SCC', tone: 'bad' },
        note: 'Many public images run as root and listen on port 80. On a default OpenShift cluster that fails. The restricted Security Context Constraint, SCC for short, forbids running as root, drops dangerous Linux capabilities and blocks privileged containers.',
        regions: [],
        cards: [
          { id: 'img', c: 0, r: 0, kind: 'box', title: 'Image', sub: ['USER root', 'port 80'], tone: 'bad' },
          { id: 'scc', c: 1, r: 0, kind: 'box', title: 'restricted-v2', sub: ['no root', 'no privileged'], tone: 'ok', badge: 'SCC' },
          { id: 'pod', c: 2, r: 0, kind: 'box', title: 'Pod', sub: ['permission denied'], tone: 'bad' },
        ],
        links: [
          { from: 'img', to: 'scc', label: 'asks', tone: 'bad' },
          { from: 'scc', to: 'pod', label: 'blocks', tone: 'bad' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'random UID, always group 0',
        result: { text: 'files must be group-writable', tone: 'warn' },
        note: 'OpenShift starts the pods of each project with a random user ID from a range that belongs to the namespace. The user is always in the root group, GID 0. So the files that your image writes must be group-writable: run chgrp -R 0 and chmod -R g=u. A fixed UID would be rejected.',
        regions: [],
        cards: [
          { id: 'ns', c: 0, r: 0, kind: 'box', title: 'Namespace', sub: ['UID range', '1000650000/10000'], tone: 'new' },
          { id: 'pod', c: 1, r: 0, kind: 'box', title: 'Pod', sub: ['UID 1000650123', 'group 0'], tone: 'ok' },
          { id: 'dir', c: 2, r: 0, kind: 'vol', title: 'Image folders', sub: ['group-writable', 'for GID 0'], tone: 'ok' },
        ],
        links: [
          { from: 'ns', to: 'pod', label: 'assigns', tone: 'new' },
          { from: 'pod', to: 'dir', label: 'writes', tone: 'ok' },
        ],
      },
      {
        view: 'layers',
        line: 'USER 1001, port 8080',
        result: { text: 'no special permission needed', tone: 'ok' },
        note: 'The fix is to build an image that follows the rules. Use a user that is not root. Use a port above 1024, such as 8080, which Spring Boot already uses by default. Write only to /tmp and to mounted volumes. Set group permissions for GID 0. Then the pod needs no special permission.',
        stacks: [
          {
            id: 'img',
            order: 'down',
            title: 'Compliant image',
            tone: 'ok',
            layers: [L('a', 'USER 1001, not root', 'ok'), L('b', 'port 8080', 'ok'), L('c', 'writes only /tmp and volumes', 'ok'), L('d', 'group 0 may write /app', 'ok')],
          },
          { id: 'res', order: 'down', title: 'On OpenShift', tone: 'ok', layers: [L('r', 'restricted-v2 allows it', 'ok'), L('p', 'Pod Running', 'ok')] },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'oc adm policy add-scc-to-user anyuid -z payments',
        result: { text: 'an exception, not the default fix', tone: 'warn' },
        note: 'An SCC is granted to a service account. A pod cannot ask for one. Granting anyuid or privileged is a security decision for the cluster administrator. In a regulated environment it should be a rare exception that someone reviews, not the usual fix.',
        regions: [],
        cards: [
          { id: 'adm', c: 0, r: 0, kind: 'user', title: 'Cluster admin', sub: ['reviews the request'], tone: 'new' },
          { id: 'grant', c: 1, r: 0, kind: 'box', title: 'Grant SCC anyuid', sub: ['one service account'], tone: 'warn', badge: 'exception' },
          { id: 'sa', c: 2, r: 0, kind: 'box', title: 'ServiceAccount', sub: ['payments'], tone: 'ok' },
          { id: 'rbac', c: 1, r: 1, kind: 'file', title: 'RBAC', sub: ['who may use', 'which SCC'], tone: 'ok' },
        ],
        links: [
          { from: 'adm', to: 'grant', label: 'decides', tone: 'new' },
          { from: 'grant', to: 'sa', label: 'to', tone: 'warn' },
        ],
      },
    ],
  },
  {
    id: 'operators',
    label: 'Operators and delivery',
    title: 'Operators manage software like a human operator would, and pipelines deliver to the cluster',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'kind: PostgresCluster, replicas: 3',
        result: { text: 'you declare it, the Operator does it', tone: 'ok' },
        note: 'An Operator is a controller for one application. You describe what you want in a custom resource, for example a PostgresCluster with 3 replicas. The Operator creates and looks after the pods, volumes, backups and upgrades to match it.',
        regions: [],
        cards: [
          { id: 'cr', c: 0, r: 0, kind: 'file', title: 'Custom resource', sub: ['PostgresCluster', 'replicas: 3'], tone: 'new' },
          { id: 'op', c: 1, r: 0, kind: 'box', title: 'Operator', sub: ['watches it'], tone: 'ok', badge: 'controller' },
          { id: 'db', c: 2, r: 0, kind: 'box', title: 'Database pods', sub: ['3 replicas', 'backups'], tone: 'ok' },
        ],
        links: [
          { from: 'op', to: 'cr', label: 'watches', tone: 'new' },
          { from: 'op', to: 'db', label: 'manages', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'Operator Lifecycle Manager',
        result: { text: 'the platform runs on Operators too', tone: 'ok' },
        note: 'The Operator Lifecycle Manager, OLM, installs and updates Operators from the catalogues in OperatorHub. The platform itself is also run by Operators. The Cluster Version Operator updates OpenShift, and each core part, such as the network, ingress and authentication, has its own Operator.',
        regions: [],
        cards: [
          { id: 'hub', c: 0, r: 0, kind: 'box', title: 'OperatorHub', sub: ['certified and', 'community'], tone: 'new' },
          { id: 'olm', c: 1, r: 0, kind: 'box', title: 'OLM', sub: ['install, update', 'remove'], tone: 'ok' },
          { id: 'cvo', c: 2, r: 0, kind: 'box', title: 'Version Operator', sub: ['updates', 'OpenShift'], tone: 'ok' },
        ],
        links: [{ from: 'hub', to: 'olm', label: 'catalogues', tone: 'new' }],
      },
      {
        view: 'grid',
        cols: 4,
        gap: 40,
        line: 'pipeline + GitOps',
        result: { text: 'Git is the record of what runs', tone: 'ok' },
        note: 'Delivery on OpenShift is usually a pipeline plus GitOps. A Tekton pipeline builds, tests and scans the image on every commit, and then updates a Git repository of manifests. Argo CD watches that repository and applies the change to the cluster. So Git records what runs.',
        regions: [],
        cards: [
          { id: 'git', c: 0, r: 0, kind: 'file', title: 'Git commit', sub: ['app code'], tone: 'new' },
          { id: 'tek', c: 1, r: 0, kind: 'box', title: 'Tekton', sub: ['build, test', 'scan, push'], tone: 'ok' },
          { id: 'man', c: 2, r: 0, kind: 'file', title: 'Manifests', sub: ['image tag', 'updated'], tone: 'ok' },
          { id: 'arg', c: 3, r: 0, kind: 'box', title: 'Argo CD', sub: ['syncs to', 'the cluster'], tone: 'ok' },
        ],
        links: [
          { from: 'git', to: 'tek', label: 'triggers', tone: 'new' },
          { from: 'tek', to: 'man', label: 'updates', tone: 'ok' },
          { from: 'arg', to: 'man', label: 'watches', tone: 'ok' },
        ],
      },
    ],
  },
];
