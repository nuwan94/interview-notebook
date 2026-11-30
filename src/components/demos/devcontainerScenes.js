// Frame data for the Dev Containers walk-through. Every scene is drawn by CtStage: the laptop, the container
// and the registry as a grid, the container image as layers, and the lifecycle commands as a timeline.

import { CtStage } from './CtStage.jsx';

const L = (id, text, tone, tag, more = {}) => ({ id, text, tone, tag, ...more });

export const DEVCONTAINER_SCENES = [
  {
    id: 'open',
    label: 'Reopen in container',
    title: 'The development environment is a file in the repository, so everyone gets the same one',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 4,
        gap: 56,
        line: 'git clone payments-service',
        result: { text: 'the environment comes with the code', tone: 'ok' },
        note: 'The repository holds the source code and a file, .devcontainer/devcontainer.json. The file names the base image, the tools to add, the editor extensions, the ports and the set-up commands. A new developer needs only Docker and an editor that supports dev containers.',
        regions: [{ id: 'lap', title: 'Developer laptop', c: 0, r: 0, cw: 1, rh: 1, solid: true }],
        cards: [
          { id: 'dev', c: 0, r: 0, kind: 'user', title: 'Developer', sub: ['Docker + editor'], tone: 'new' },
          { id: 'repo', c: 2, r: 0, kind: 'file', title: 'Git repository', sub: ['source code', 'the config file'], tone: 'ok' },
        ],
        links: [{ from: 'dev', to: 'repo', label: 'clone', tone: 'ok' }],
      },
      {
        view: 'grid',
        cols: 4,
        gap: 56,
        line: 'Reopen in Container',
        result: { text: 'build the image, start the container', tone: 'ok' },
        note: 'The tool reads devcontainer.json and pulls or builds the image. It adds the Features, which are small installable add-ons such as Java, Git and the Docker CLI. Then it starts the container with your source folder mounted into it.',
        regions: [{ id: 'dk', title: 'Docker on your laptop', c: 1, r: 0, cw: 3, rh: 1 }],
        cards: [
          { id: 'file', c: 0, r: 0, kind: 'file', title: 'Config file', sub: ['image, features'], tone: 'new' },
          { id: 'img', c: 1, r: 0, kind: 'box', title: 'Image', sub: ['java 21', 'maven, git'], tone: 'new' },
          { id: 'ctr', c: 2, r: 0, kind: 'box', title: 'Dev container', sub: ['/workspaces'], tone: 'ok', badge: 'running' },
        ],
        links: [
          { from: 'file', to: 'img', label: 'reads', tone: 'new' },
          { from: 'img', to: 'ctr', label: 'starts', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 4,
        gap: 56,
        line: 'the editor connects to the container',
        result: { text: 'tools run inside, the window stays here', tone: 'ok' },
        note: 'The editor installs a small server inside the container and connects to it. The language server, the debugger, the terminal and your extensions all run in the container. So the code is built and run with the JDK of the container, while the window stays on your laptop.',
        regions: [{ id: 'ctr', title: 'Dev container', c: 1, r: 0, cw: 3, rh: 2 }],
        cards: [
          { id: 'win', c: 0, r: 0, kind: 'user', title: 'Editor window', sub: ['on your laptop'], tone: 'new' },
          { id: 'srv', c: 1, r: 0, kind: 'box', title: 'Editor server', sub: ['in the container'], tone: 'ok' },
          { id: 'jdk', c: 2, r: 0, kind: 'box', title: 'JDK 21 + Maven', sub: ['same for all'], tone: 'ok' },
          { id: 'ext', c: 1, r: 1, kind: 'box', title: 'Extensions', sub: ['Java, Spring'], tone: 'ok' },
          { id: 'ws', c: 3, r: 1, kind: 'vol', title: 'Source code', sub: ['/workspaces'], tone: 'ok' },
        ],
        links: [
          { from: 'win', to: 'srv', label: 'remote', tone: 'ok' },
          { from: 'srv', to: 'jdk', label: 'uses', tone: 'ok' },
          { from: 'srv', to: 'ext', label: 'runs', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 4,
        gap: 56,
        line: 'Rebuild Container',
        result: { text: 'a broken setup is replaced, not repaired', tone: 'ok' },
        note: 'Your source files live in a bind mount of the local folder, or in a Docker volume, which is faster on Windows and macOS. The container holds tools, not data. So you fix a broken environment by rebuilding the container, and your code stays where it is.',
        regions: [],
        cards: [
          { id: 'old', c: 0, r: 0, kind: 'box', title: 'Old container', sub: ['wrong version'], tone: 'bad', off: true },
          { id: 'new', c: 2, r: 0, kind: 'box', title: 'New container', sub: ['clean tools'], tone: 'ok', badge: 'rebuilt' },
          { id: 'ws', c: 3, r: 0, kind: 'vol', title: 'Workspace', sub: ['bind or volume'], tone: 'ok' },
        ],
        links: [
          { from: 'old', to: 'new', label: 'redo', tone: 'new' },
          { from: 'new', to: 'ws', label: 'mounts', tone: 'ok' },
        ],
      },
    ],
  },
  {
    id: 'config',
    label: 'devcontainer.json and lifecycle',
    title: 'One file, a few building blocks, and commands that run in a fixed order',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 3,
        gap: 80,
        line: '"image" or "build" or "dockerComposeFile"',
        result: { text: 'three ways to choose the base', tone: 'ok' },
        note: 'The base can be a ready image, such as mcr.microsoft.com/devcontainers/java. It can be a build section that points to your own Dockerfile. Or it can be a Docker Compose file whose service becomes the dev container. Teams usually start from a ready image and add Features.',
        regions: [],
        cards: [
          { id: 'json', c: 0, r: 1, kind: 'file', title: 'devcontainer.json', sub: ['name', 'features'], tone: 'new' },
          { id: 'img', c: 2, r: 0, kind: 'box', title: 'image', sub: ['ready base image'], tone: 'ok' },
          { id: 'bld', c: 2, r: 1, kind: 'box', title: 'build', sub: ['your Dockerfile'], tone: 'ok' },
          { id: 'cmp', c: 2, r: 2, kind: 'box', title: 'dockerComposeFile', sub: ['plus services'], tone: 'ok' },
        ],
        links: [
          { from: 'json', to: 'img', label: 'option 1', tone: 'ok' },
          { from: 'json', to: 'bld', label: 'option 2', tone: 'ok' },
          { from: 'json', to: 'cmp', label: 'option 3', tone: 'ok' },
        ],
      },
      {
        view: 'layers',
        line: '"features": { java, maven, docker-in-docker }',
        result: { text: 'add tools without a long Dockerfile', tone: 'ok' },
        note: 'A Feature is a reusable installer, published to a registry such as ghcr.io/devcontainers/features. It has options, such as the Java version. The tool installs the Features on top of the base image, one after the other, in a fixed order. So your own Dockerfile stays small or disappears.',
        stacks: [
          { id: 'reg', title: 'Feature registry', sub: 'ghcr.io/devcontainers/features', tone: 'new', layers: [L('j', 'java', 'new'), L('m', 'maven', 'new'), L('d', 'docker-in-docker', 'new')] },
          {
            id: 'img',
            title: 'Dev container image',
            sub: 'built from the bottom up',
            layers: [
              L('base', 'base image: java:1-21-bookworm', 'ok'),
              L('fj', 'Feature: java 21', 'ok', 'installed'),
              L('fm', 'Feature: maven 3.9', 'ok', 'installed'),
              L('fd', 'Feature: docker-in-docker', 'ok', 'installed'),
            ],
          },
        ],
        links: [{ from: 'reg', to: 'img', label: 'installed into', tone: 'ok' }],
      },
      {
        view: 'timeline',
        line: 'initializeCommand → onCreateCommand → postCreateCommand → postStartCommand',
        result: { text: 'fixed order, one place each', tone: 'ok' },
        note: 'Lifecycle commands run at set moments. initializeCommand runs first, on the host. Inside the new container, onCreateCommand, updateContentCommand and postCreateCommand run once. Then postStartCommand runs on every start, and postAttachCommand runs each time the editor attaches. Keep them quick and safe to repeat.',
        axis: { to: 6, unit: '', ticks: [0, 1, 2, 3, 4, 5, 6] },
        lanes: [
          { id: 'host', title: 'On the host', sub: 'before the container exists', segs: [{ from: 0, to: 1, text: 'initialize', tone: 'warn' }] },
          {
            id: 'make',
            title: 'Once, in the new container',
            sub: 'creation',
            segs: [
              { from: 1, to: 2, text: 'onCreate', tone: 'ok' },
              { from: 2, to: 3, text: 'update', tone: 'ok' },
              { from: 3, to: 4, text: 'postCreate', tone: 'ok' },
            ],
          },
          { id: 'start', title: 'Every start', sub: 'each time the container starts', segs: [{ from: 4, to: 5, text: 'postStart', tone: 'new' }] },
          { id: 'attach', title: 'Every attach', sub: 'each time the editor connects', segs: [{ from: 5, to: 6, text: 'postAttach', tone: 'new' }] },
        ],
      },
      {
        view: 'grid',
        cols: 4,
        gap: 40,
        line: '"customizations", "forwardPorts", "remoteUser", "containerEnv"',
        result: { text: 'settings for the tool and the user', tone: 'ok' },
        note: 'customizations holds the editor extensions and settings. forwardPorts makes container ports such as 8080 and 5005 available on localhost. remoteUser is the user inside the container, and it should not be root. containerEnv sets environment variables, such as SPRING_PROFILES_ACTIVE.',
        regions: [{ id: 'json', title: 'devcontainer.json', c: 0, r: 0, cw: 4, rh: 1 }],
        cards: [
          { id: 'cus', c: 0, r: 0, kind: 'box', title: 'customizations', sub: ['extensions', 'settings'], tone: 'ok' },
          { id: 'por', c: 1, r: 0, kind: 'box', title: 'forwardPorts', sub: ['8080, 5005'], tone: 'ok' },
          { id: 'usr', c: 2, r: 0, kind: 'box', title: 'remoteUser', sub: ['vscode, not root'], tone: 'ok' },
          { id: 'env', c: 3, r: 0, kind: 'box', title: 'containerEnv', sub: ['SPRING_PROFILES', '_ACTIVE=dev'], tone: 'ok' },
        ],
      },
    ],
  },
  {
    id: 'services',
    label: 'With services and teams',
    title: 'Add a database through Compose, prebuild the image, and mind the security trade-offs',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 4,
        gap: 56,
        line: '"dockerComposeFile": "compose.yaml", "service": "app"',
        result: { text: 'the database sits next to the dev container', tone: 'ok' },
        note: 'With dockerComposeFile, the dev container is one Compose service. The database and Redis are other services on the same network. The code in the dev container reaches Postgres at db:5432, just as it will in a production-like setup. forwardPorts shows port 8080 in your browser.',
        regions: [
          { id: 'proj', title: 'Compose project', c: 1, r: 0, cw: 3, rh: 2 },
          { id: 'net', title: 'one network, DNS by service name', c: 1, r: 0, cw: 3, d: 1 },
        ],
        cards: [
          { id: 'br', c: 0, r: 0, kind: 'user', title: 'Browser', sub: ['localhost:8080'], tone: 'new' },
          { id: 'app', c: 1, r: 0, kind: 'box', title: 'app', sub: ['dev container', 'JDK, Maven'], tone: 'new' },
          { id: 'db', c: 2, r: 0, kind: 'box', title: 'db', sub: ['postgres:16'], tone: 'ok' },
          { id: 'redis', c: 3, r: 0, kind: 'box', title: 'redis', sub: ['redis:7'], tone: 'ok' },
        ],
        links: [
          { from: 'br', to: 'app', label: '8080', tone: 'new' },
          { from: 'app', to: 'db', label: 'db:5432', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 80,
        line: 'devcontainer build --image-name registry/team/payments-dev:1.4',
        result: { text: 'build once, open in seconds', tone: 'ok' },
        note: 'Building the Features and downloading dependencies takes minutes. A prebuild does that work once, in CI. It pushes the image to a registry, and devcontainer.json points to the image. So opening the project takes seconds, and everyone gets the same tested image.',
        regions: [],
        cards: [
          { id: 'ci', c: 0, r: 0, kind: 'box', title: 'CI pipeline', sub: ['devcontainer build'], tone: 'new' },
          { id: 'reg', c: 1, r: 0, kind: 'box', title: 'Registry', sub: ['payments-dev:1.4'], tone: 'ok' },
          { id: 'dev', c: 2, r: 0, kind: 'user', title: 'Developer', sub: ['opens in seconds'], tone: 'ok' },
        ],
        links: [
          { from: 'ci', to: 'reg', label: 'pushes', tone: 'new' },
          { from: 'dev', to: 'reg', label: 'pulls', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 90,
        line: 'Testcontainers needs a Docker daemon',
        result: { text: 'two ways, two different risks', tone: 'warn' },
        note: 'Docker-in-Docker starts a separate daemon inside the dev container. It is isolated from the host, but it needs privileged mode. Docker-outside-of-Docker mounts the host socket. It is simple and fast, but the container can then control the Docker of the host, which is the same as root access.',
        regions: [
          { id: 'a', title: 'docker-in-docker', c: 0, r: 0, cw: 3, rh: 1 },
          { id: 'b', title: 'docker-outside-of-docker', c: 0, r: 1, cw: 3, rh: 1 },
        ],
        cards: [
          { id: 'ca', c: 0, r: 0, kind: 'box', title: 'Dev container', sub: ['docker CLI'], tone: 'ok' },
          { id: 'da', c: 2, r: 0, kind: 'box', title: 'Own daemon', sub: ['privileged mode'], tone: 'warn', badge: 'isolated' },
          { id: 'cb', c: 0, r: 1, kind: 'box', title: 'Dev container', sub: ['docker CLI'], tone: 'ok' },
          { id: 'db', c: 2, r: 1, kind: 'box', title: 'Host daemon', sub: ['all host containers'], tone: 'bad', badge: 'root-like' },
        ],
        links: [
          { from: 'ca', to: 'da', label: 'own socket', tone: 'warn' },
          { from: 'cb', to: 'db', label: 'docker.sock', tone: 'bad' },
        ],
      },
      {
        view: 'layers',
        line: 'a dev container is code that runs near your secrets',
        result: { text: 'trust the repository before you open it', tone: 'warn' },
        note: 'A dev container is a real container with your source code and credentials close by. An unknown repository can run commands through its lifecycle commands, so opening it is a trust decision. Use a user that is not root, avoid privileged mode, pull base images from your own registry, and keep real secrets out of the file.',
        stacks: [
          { id: 'risk', title: 'Risks', tone: 'bad', layers: [L('r1', 'unknown repo runs commands', 'bad'), L('r2', 'privileged mode or docker.sock', 'bad'), L('r3', 'secrets in devcontainer.json', 'bad')] },
          {
            id: 'safe',
            title: 'Safe defaults',
            tone: 'ok',
            layers: [
              L('s1', 'workspace trust: read the file first', 'ok'),
              L('s2', 'non-root remoteUser', 'ok'),
              L('s3', 'secrets from a vault', 'ok'),
              L('s4', 'approved internal registry', 'ok'),
            ],
          },
        ],
      },
    ],
  },
];
