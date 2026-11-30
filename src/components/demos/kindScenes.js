// Frame data for the kind (Kubernetes IN Docker) walk-through. Every scene is drawn by CtStage: Docker and the
// node containers as a grid, with a layer stack for the image and a timeline for the CI job.

import { CtStage } from './CtStage.jsx';

const L = (id, text, tone, tag, more = {}) => ({ id, text, tone, tag, ...more });

export const KIND_SCENES = [
  {
    id: 'cluster',
    label: 'A cluster made of containers',
    title: 'kind runs each Kubernetes node as a Docker container',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'kind create cluster',
        result: { text: 'one command, Docker is all you need', tone: 'ok' },
        note: 'kind means Kubernetes IN Docker. It was built to test Kubernetes itself, and today it is a common tool for CI and local clusters. You need only Docker. Each node of the cluster is one container.',
        regions: [{ id: 'dk', title: 'Docker on your machine', c: 1, r: 0, cw: 2, rh: 1 }],
        cards: [
          { id: 'cmd', c: 0, r: 0, kind: 'box', title: 'kind', sub: ['create cluster'], tone: 'new' },
          { id: 'node', c: 2, r: 0, kind: 'box', title: 'Node container', sub: ['kind-control-plane'], tone: 'ok' },
        ],
        links: [{ from: 'cmd', to: 'node', label: 'asks Docker', tone: 'new' }],
      },
      {
        view: 'layers',
        line: 'docker run kindest/node',
        result: { text: 'a node is an image with Kubernetes inside', tone: 'ok' },
        note: 'kind pulls a node image, kindest/node. It holds systemd, a container runtime (containerd) and the Kubernetes programs. kind starts it as a container. Inside, kubeadm sets up the control plane: the API server, etcd, the scheduler and the controller manager.',
        stacks: [
          {
            id: 'node',
            order: 'down',
            title: 'Node container kind-control-plane',
            sub: 'image kindest/node',
            tone: 'ok',
            layers: [
              L('cp', 'control plane: API server, etcd, scheduler', 'new', 'kubeadm'),
              L('kl', 'kubelet', 'ok'),
              L('cd', 'containerd', 'ok'),
              L('sd', 'systemd', 'none'),
            ],
          },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'kubectl get nodes',
        result: { text: 'context kind-kind', tone: 'ok' },
        note: 'kind writes a kubeconfig entry and sets the context kind-kind. So kubectl talks to the API server through a localhost port that leads to the node container. After that, everything is ordinary Kubernetes: Deployments, Services and Pods.',
        regions: [{ id: 'dk', title: 'Docker', c: 1, r: 0, cw: 2, rh: 1 }],
        cards: [
          { id: 'ctl', c: 0, r: 0, kind: 'user', title: 'kubectl', sub: ['kind-kind'], tone: 'new' },
          { id: 'api', c: 1, r: 0, kind: 'box', title: 'API server', sub: ['127.0.0.1:port'], tone: 'ok' },
          { id: 'wl', c: 2, r: 0, kind: 'box', title: 'Your workloads', sub: ['Deployments, Services'], tone: 'ok' },
        ],
        links: [
          { from: 'ctl', to: 'api', label: 'kubeconfig', tone: 'new' },
          { from: 'api', to: 'wl', label: 'schedules', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'kind create cluster --config kind-config.yaml',
        result: { text: '1 control plane + 2 workers', tone: 'ok' },
        note: 'A config file adds more nodes. One control plane and two workers let you test scheduling, affinity, PodDisruptionBudgets and rolling updates across nodes. Several control planes, with a built-in load balancer container, let you test high availability.',
        regions: [{ id: 'dk', title: 'Docker', c: 1, r: 0, cw: 2, rh: 3 }],
        cards: [
          { id: 'cfg', c: 0, r: 1, kind: 'file', title: 'kind-config.yaml', sub: ['1 control plane', '2 workers'], tone: 'new' },
          { id: 'n1', c: 2, r: 0, kind: 'box', title: 'kind-control-plane', sub: ['container'], tone: 'ok' },
          { id: 'n2', c: 2, r: 1, kind: 'box', title: 'kind-worker', sub: ['container'], tone: 'ok' },
          { id: 'n3', c: 2, r: 2, kind: 'box', title: 'kind-worker2', sub: ['container'], tone: 'ok' },
        ],
        links: [
          { from: 'cfg', to: 'n1', label: 'creates', tone: 'ok' },
          { from: 'cfg', to: 'n2', label: 'creates', tone: 'ok' },
          { from: 'cfg', to: 'n3', label: 'creates', tone: 'ok' },
        ],
      },
    ],
  },
  {
    id: 'images',
    label: 'Images and access',
    title: 'Nodes do not see your local images, and ports are not published by default',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'docker build -t bank/app:dev .',
        result: { text: 'the pod fails with ErrImagePull', tone: 'bad' },
        note: 'The nodes of the cluster have their own container runtime, separate from the images on your machine. An image that you just built with docker build is not inside the cluster. So the pod fails with ErrImagePull.',
        regions: [],
        cards: [
          { id: 'img', c: 0, r: 0, kind: 'box', title: 'Local image', sub: ['bank/app:dev', 'on your machine'], tone: 'new' },
          { id: 'node', c: 1, r: 0, kind: 'box', title: 'kind node', sub: ['own containerd'], tone: 'ok' },
          { id: 'pod', c: 2, r: 0, kind: 'box', title: 'Pod', sub: ['ErrImagePull'], tone: 'bad' },
        ],
        links: [
          { from: 'node', to: 'img', label: 'cannot see', tone: 'bad', dashed: true },
          { from: 'node', to: 'pod', label: 'cannot pull', tone: 'bad' },
        ],
      },
      {
        view: 'grid',
        cols: 4,
        gap: 50,
        line: 'kind load docker-image bank/app:dev',
        result: { text: 'copy the image into the nodes', tone: 'ok' },
        note: 'kind load docker-image copies the image into every node. Use a specific tag, not latest. With latest, Kubernetes pulls from the registry by default (imagePullPolicy Always), and that fails. For many images, run a local registry container on the kind network instead.',
        regions: [],
        cards: [
          { id: 'img', c: 0, r: 0, kind: 'box', title: 'Local image', sub: ['bank/app:dev'], tone: 'new' },
          { id: 'load', c: 1, r: 0, kind: 'box', title: 'kind load', sub: ['docker-image'], tone: 'ok' },
          { id: 'node', c: 2, r: 0, kind: 'box', title: 'kind node', sub: ['image present'], tone: 'ok' },
          { id: 'pod', c: 3, r: 0, kind: 'box', title: 'Pod', sub: ['Running'], tone: 'ok' },
        ],
        links: [
          { from: 'img', to: 'load', label: 'input', tone: 'ok' },
          { from: 'load', to: 'node', label: 'copies', tone: 'ok' },
          { from: 'node', to: 'pod', label: 'starts', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 4,
        gap: 50,
        line: 'extraPortMappings: 80 and 443',
        result: { text: 'open localhost in your browser', tone: 'ok' },
        note: 'The quickest way to reach a Service from your browser is kubectl port-forward. For something closer to production, create the cluster with extraPortMappings, which map host ports 80 and 443 to the node. Install an ingress controller such as ingress-nginx, and then use Ingress objects with localhost host names.',
        regions: [{ id: 'cl', title: 'kind cluster', c: 1, r: 0, cw: 3, rh: 1 }],
        cards: [
          { id: 'br', c: 0, r: 0, kind: 'user', title: 'Browser', sub: ['localhost:80'], tone: 'new' },
          { id: 'map', c: 1, r: 0, kind: 'box', title: 'Port mapping', sub: ['host 80 → node'], tone: 'ok' },
          { id: 'ing', c: 2, r: 0, kind: 'box', title: 'ingress-nginx', sub: ['host + path'], tone: 'ok' },
          { id: 'svc', c: 3, r: 0, kind: 'box', title: 'Service', sub: ['payments'], tone: 'ok' },
        ],
        links: [
          { from: 'br', to: 'map', label: 'HTTP', tone: 'new' },
          { from: 'map', to: 'ing', label: 'node port', tone: 'ok' },
          { from: 'ing', to: 'svc', label: 'routes', tone: 'ok' },
        ],
      },
    ],
  },
  {
    id: 'ci',
    label: 'Testing in CI',
    title: 'Fast, disposable clusters make Kubernetes tests repeatable',
    stage: CtStage,
    frames: [
      {
        view: 'timeline',
        line: 'kind create cluster  →  helm install  →  tests  →  kind delete cluster',
        result: { text: 'a clean cluster for every run', tone: 'ok' },
        note: 'A CI job, such as GitHub Actions or GitLab, can create a cluster in about a minute. It deploys the app with Helm or kubectl, runs the integration or end-to-end tests, and deletes the cluster. Each run starts clean, so there is no state left over from an earlier run.',
        axis: { to: 6, unit: ' min', ticks: [0, 1, 2, 3, 4, 5, 6] },
        lanes: [
          {
            id: 'ci',
            title: 'CI job on a pull request',
            sub: 'one run',
            segs: [
              { from: 0, to: 1, text: 'create', tone: 'new' },
              { from: 1, to: 2, text: 'deploy', tone: 'ok' },
              { from: 2, to: 5, text: 'run the tests', tone: 'ok' },
              { from: 5, to: 6, text: 'delete', tone: 'warn' },
            ],
          },
        ],
      },
      {
        view: 'layers',
        line: 'what kind is, and is not',
        result: { text: 'a test tool, not a platform', tone: 'warn' },
        note: 'kind is not a production platform. It has no cloud load balancers, so a LoadBalancer Service stays pending unless you add something like MetalLB or cloud-provider-kind. It also uses the CPU and memory of your machine. Use it to test manifests, Helm charts, operators and rollouts.',
        stacks: [
          { id: 'good', title: 'Good for', tone: 'ok', layers: [L('a', 'manifests and Helm charts', 'ok'), L('b', 'operators', 'ok'), L('c', 'rollouts and probes', 'ok')] },
          { id: 'bad', title: 'Not for', tone: 'warn', layers: [L('d', 'production', 'warn'), L('e', 'performance numbers', 'warn'), L('f', 'LoadBalancer without MetalLB', 'warn', 'pending')] },
        ],
      },
    ],
  },
];
