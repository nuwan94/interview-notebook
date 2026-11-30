// Frame data for the minikube walk-through. Every scene is drawn by CtStage: the driver, node and clients as a
// grid, and the profiles and addons as stacks.

import { CtStage } from './CtStage.jsx';

const L = (id, text, tone, tag, more = {}) => ({ id, text, tone, tag, ...more });

export const MINIKUBE_SCENES = [
  {
    id: 'start',
    label: 'minikube start',
    title: 'minikube builds a one-node Kubernetes cluster on your laptop through a driver',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'minikube start --driver=docker --cpus=4 --memory=8g',
        result: { text: 'the driver provides the machine', tone: 'ok' },
        note: 'minikube start picks a driver. The driver is the technology that provides the machine the cluster runs on. It can be Docker, which uses a container and is the most common choice, or a virtual machine such as VirtualBox, Hyper-V, QEMU, KVM or HyperKit. The driver decides the start time, the resources and which features work.',
        regions: [],
        cards: [
          { id: 'cmd', c: 0, r: 0, kind: 'box', title: 'minikube start', sub: ['--cpus=4', '--memory=8g'], tone: 'new' },
          { id: 'drv', c: 1, r: 0, kind: 'box', title: 'Driver', sub: ['docker, Hyper-V', 'QEMU, VirtualBox'], tone: 'ok' },
          { id: 'node', c: 2, r: 0, kind: 'box', title: 'Minikube node', sub: ['container or VM'], tone: 'ok' },
        ],
        links: [
          { from: 'cmd', to: 'drv', label: 'picks', tone: 'new' },
          { from: 'drv', to: 'node', label: 'creates', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'kubectl config current-context',
        result: { text: 'context: minikube', tone: 'ok' },
        note: 'On that node, minikube installs a container runtime (containerd, CRI-O or Docker) and Kubernetes. The control plane and the worker run on the same node. minikube writes the kubeconfig and sets the kubectl context to minikube.',
        regions: [{ id: 'node', title: 'Minikube node', c: 1, r: 0, cw: 2, rh: 1 }],
        cards: [
          { id: 'ctl', c: 0, r: 0, kind: 'user', title: 'kubectl', sub: ['context minikube'], tone: 'new' },
          { id: 'rt', c: 1, r: 0, kind: 'box', title: 'Runtime', sub: ['containerd'], tone: 'ok' },
          { id: 'k8s', c: 2, r: 0, kind: 'box', title: 'Kubernetes', sub: ['control plane + worker'], tone: 'ok' },
        ],
        links: [{ from: 'ctl', to: 'rt', label: 'kubeconfig', tone: 'new' }],
      },
      {
        view: 'layers',
        line: 'minikube start -p test --kubernetes-version=v1.30.0',
        result: { text: 'several clusters side by side', tone: 'ok' },
        note: 'Profiles let you keep several clusters at the same time. Each one has its own driver, size and Kubernetes version. minikube stop pauses a cluster, and minikube delete removes it.',
        stacks: [
          { id: 'a', title: 'Profile minikube', sub: 'the default', tone: 'ok', layers: [L('a1', 'v1.31, 4 CPUs', 'ok')] },
          { id: 'b', title: 'Profile legacy', sub: 'to test an upgrade', tone: 'ok', layers: [L('b1', 'v1.28', 'ok')] },
          { id: 'c', title: 'Profile multinode', sub: '--nodes=3', tone: 'ok', layers: [L('c1', '3 nodes', 'ok')] },
        ],
      },
    ],
  },
  {
    id: 'access',
    label: 'Reaching your applications',
    title: 'The cluster sits behind the driver, so minikube gives you helpers to reach it',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'minikube service payments --url',
        result: { text: 'a URL that works for your driver', tone: 'ok' },
        note: 'A NodePort Service opens a port on the node. The command minikube service payments --url prints a URL that works for your driver. With the Docker driver on macOS and Windows, it may start a tunnel. minikube ip gives the node address when you can reach it directly.',
        regions: [{ id: 'cl', title: 'minikube cluster', c: 2, r: 0, cw: 1, rh: 1 }],
        cards: [
          { id: 'br', c: 0, r: 0, kind: 'user', title: 'Browser', sub: ['127.0.0.1:50321'], tone: 'new' },
          { id: 'cmd', c: 1, r: 0, kind: 'box', title: 'minikube service', sub: ['prints or tunnels'], tone: 'ok' },
          { id: 'svc', c: 2, r: 0, kind: 'box', title: 'Service', sub: ['NodePort 30080'], tone: 'ok' },
        ],
        links: [
          { from: 'br', to: 'cmd', label: 'URL', tone: 'new' },
          { from: 'cmd', to: 'svc', label: 'forwards', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'minikube tunnel',
        result: { text: 'EXTERNAL-IP is no longer pending', tone: 'ok' },
        note: 'A LoadBalancer Service stays pending, because there is no cloud. Run minikube tunnel in another terminal. It assigns an external IP on your machine and forwards the traffic, so it behaves like a cloud load balancer for local tests.',
        regions: [],
        cards: [
          { id: 'cli', c: 0, r: 0, kind: 'user', title: 'Client', sub: ['curl EXTERNAL-IP'], tone: 'new' },
          { id: 'tun', c: 1, r: 0, kind: 'box', title: 'minikube tunnel', sub: ['assigns the IP'], tone: 'ok' },
          { id: 'lb', c: 2, r: 0, kind: 'box', title: 'LoadBalancer', sub: ['EXTERNAL-IP', 'was pending'], tone: 'warn' },
        ],
        links: [
          { from: 'cli', to: 'tun', label: 'request', tone: 'new' },
          { from: 'tun', to: 'lb', label: 'forwards', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'minikube addons enable ingress',
        result: { text: 'routing by host name', tone: 'ok' },
        note: 'For routing by host name, enable the ingress addon, which is ingress-nginx. Run minikube addons enable ingress. Then use Ingress objects, and map the host name to the cluster address in your hosts file. The dashboard addon shows the cluster resources in a browser.',
        regions: [],
        cards: [
          { id: 'add', c: 0, r: 0, kind: 'box', title: 'Ingress addon', sub: ['ingress-nginx'], tone: 'ok' },
          { id: 'ing', c: 1, r: 0, kind: 'file', title: 'Ingress', sub: ['payments.local', 'host + path'], tone: 'new' },
          { id: 'svc', c: 2, r: 0, kind: 'box', title: 'Service', sub: ['ClusterIP'], tone: 'ok' },
        ],
        links: [
          { from: 'add', to: 'ing', label: 'serves', tone: 'ok' },
          { from: 'ing', to: 'svc', label: 'routes', tone: 'ok' },
        ],
      },
    ],
  },
  {
    id: 'images',
    label: 'Images and addons',
    title: 'Get your own image into the cluster and add platform features on demand',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'minikube image load   or   minikube docker-env',
        result: { text: 'two ways to get the image in', tone: 'ok' },
        note: 'The cluster has its own runtime, so a locally built image must be brought into it. Option one: minikube image load bank/app:dev copies it. Option two: eval $(minikube docker-env) points your docker command at the Docker daemon in the cluster, so docker build creates the image directly inside the node.',
        regions: [{ id: 'node', title: 'Minikube node', c: 2, r: 0, cw: 1, rh: 2 }],
        cards: [
          { id: 'img', c: 0, r: 0, kind: 'box', title: 'Local image', sub: ['bank/app:dev'], tone: 'new' },
          { id: 'load', c: 1, r: 0, kind: 'box', title: 'image load', sub: ['copy into node'], tone: 'ok' },
          { id: 'env', c: 1, r: 1, kind: 'box', title: 'docker-env', sub: ['build inside'], tone: 'ok' },
          { id: 'node', c: 2, r: 0, kind: 'box', title: 'Image', sub: ['available'], tone: 'ok' },
        ],
        links: [
          { from: 'img', to: 'load', label: 'option 1', tone: 'ok' },
          { from: 'load', to: 'node', label: 'copies', tone: 'ok' },
          { from: 'env', to: 'node', label: 'option 2', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 70,
        line: 'imagePullPolicy: IfNotPresent',
        result: { text: 'use the local image, do not pull', tone: 'ok' },
        note: 'For a local image with a fixed tag, set imagePullPolicy to Never or IfNotPresent. Otherwise Kubernetes tries to pull the image from a registry, and that fails. Another option is the registry addon. It runs a registry inside the cluster, and you push your images to it.',
        regions: [],
        cards: [
          { id: 'pod', c: 0, r: 0, kind: 'file', title: 'Pod spec', sub: ['IfNotPresent'], tone: 'ok' },
          { id: 'reg', c: 1, r: 1, kind: 'box', title: 'Registry addon', sub: ['localhost:5000'], tone: 'ok' },
          { id: 'node', c: 2, r: 0, kind: 'box', title: 'Minikube node', sub: ['uses local image'], tone: 'ok' },
        ],
        links: [
          { from: 'pod', to: 'node', label: 'no pull', tone: 'ok' },
          { from: 'reg', to: 'node', label: 'push', tone: 'ok', dashed: true },
        ],
      },
      {
        view: 'layers',
        line: 'minikube addons list',
        result: { text: 'platform features you switch on', tone: 'ok' },
        note: 'Addons are bundled features that you switch on with one command each. They include metrics-server for kubectl top and autoscaling, ingress, the dashboard, a registry and storage provisioning. minikube addons list shows them. This is the main convenience compared with a bare kind cluster.',
        stacks: [
          {
            id: 'add',
            order: 'down',
            title: 'minikube addons enable …',
            sub: 'one command each',
            tone: 'new',
            layers: [L('m', 'metrics-server', 'ok', 'kubectl top, HPA'), L('i', 'ingress', 'ok', 'routing'), L('d', 'dashboard', 'ok', 'web UI'), L('r', 'registry', 'ok', 'local images')],
          },
        ],
      },
    ],
  },
];
