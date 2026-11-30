// Frame data for the Docker walk-through. Every scene is drawn by CtStage: image and container layers as
// stacks, the Docker host and its network as a grid, and stop signals and start-up order as timelines.

import { CtStage } from './CtStage.jsx';

const L = (id, text, tone, tag, more = {}) => ({ id, text, tone, tag, ...more });

const BUILD_GOOD = [
  L('from', 'FROM maven:3-eclipse-temurin-21', 'ok', 'cached'),
  L('pom', 'COPY pom.xml .', 'ok', 'cached'),
  L('deps', 'RUN mvn dependency:go-offline', 'ok', 'cached'),
  L('src', 'COPY src ./src', 'warn', 'rebuilt'),
  L('pkg', 'RUN mvn package', 'warn', 'rebuilt'),
];

export const DOCKER_SCENES = [
  {
    id: 'layers',
    label: 'Image layers and cache',
    title: 'An image is a stack of read-only layers, and Docker rebuilds only from the first changed line',
    stage: CtStage,
    frames: [
      {
        view: 'layers',
        line: 'FROM eclipse-temurin:21-jre',
        result: { text: 'the base layer is stored once', tone: 'ok' },
        note: 'Each Dockerfile line that changes files (FROM, COPY, RUN) adds one read-only layer. An image is a stack of these layers. Two images built on the same base share that base layer, so Docker stores it only once.',
        stacks: [
          { id: 'pay', title: 'Image payments:1.4', layers: [L('base', 'FROM eclipse-temurin:21-jre', 'ok', 'shared'), L('jar', 'COPY payments.jar', 'new')] },
          { id: 'acc', title: 'Image accounts:2.0', layers: [L('base', 'FROM eclipse-temurin:21-jre', 'ok', 'shared'), L('jar', 'COPY accounts.jar', 'new')] },
        ],
        focus: ['pay/base', 'acc/base'],
      },
      {
        view: 'layers',
        line: 'docker build -t payments:1.5 .',
        result: { text: '3 layers reused, 2 rebuilt', tone: 'ok' },
        note: 'You changed one Java file and build again. Docker reuses every layer from the bottom up, until it reaches the first line whose input changed. Here that is COPY src. That layer and every layer above it are built again.',
        stacks: [{ id: 'img', title: 'Build after a code change', sub: 'layers build from the bottom up', layers: BUILD_GOOD }],
        focus: ['img/src', 'img/pkg'],
      },
      {
        view: 'layers',
        gap: 60,
        line: 'COPY . .',
        result: { text: 'bad order: all dependencies download again', tone: 'bad' },
        note: 'A common mistake is to copy the whole project first with COPY . . and then build. Any changed file breaks the cache at that line, so Maven downloads every dependency again. The good order copies pom.xml first, downloads the dependencies, and copies the source last.',
        stacks: [
          {
            id: 'bad',
            title: 'Bad order',
            tone: 'bad',
            layers: [L('from', 'FROM maven:3-eclipse-temurin-21', 'ok', 'cached'), L('all', 'COPY . .', 'bad', 'rebuilt'), L('pkg', 'RUN mvn package', 'bad', 'slow')],
          },
          { id: 'good', title: 'Good order', tone: 'ok', layers: BUILD_GOOD },
        ],
      },
      {
        view: 'layers',
        line: '.dockerignore:  target/  .git  .env  *.log',
        result: { text: 'a small build context', tone: 'ok' },
        note: 'The build context is the folder that docker build sends to Docker. A .dockerignore file leaves out what the image does not need, such as target/, .git and .env. The upload is smaller, secrets stay out, and a changed log file cannot break the cache.',
        stacks: [
          {
            id: 'dir',
            title: 'Project folder',
            order: 'down',
            layers: [
              L('src', 'src/', 'ok'),
              L('pom', 'pom.xml', 'ok'),
              L('target', 'target/', 'off', 'ignored', { off: true }),
              L('git', '.git/', 'off', 'ignored', { off: true }),
              L('env', '.env', 'off', 'ignored', { off: true }),
              L('log', 'app.log', 'off', 'ignored', { off: true }),
            ],
          },
          { id: 'ctx', title: 'Build context', sub: 'sent to Docker', order: 'down', tone: 'ok', layers: [L('src', 'src/', 'ok'), L('pom', 'pom.xml', 'ok')] },
        ],
        links: [{ from: 'dir/pom', to: 'ctx/pom', label: 'docker build', tone: 'ok' }],
      },
    ],
  },
  {
    id: 'run',
    label: 'Image vs container',
    title: 'A container is an image plus a thin writable layer and one running process',
    stage: CtStage,
    frames: [
      {
        view: 'layers',
        gap: 64,
        line: 'docker run payments:1.4   (twice)',
        result: { text: 'one image, two containers', tone: 'ok' },
        note: 'docker run makes a container from an image. It puts a thin writable layer on top of the read-only image layers and starts one main process, called PID 1. Many containers can start from the same image, and each one gets its own writable layer.',
        stacks: [
          { id: 'a', title: 'Container A', sub: 'PID 1: java -jar app.jar', layers: [L('ro', 'image layers', 'none'), L('rw', 'writable layer', 'new', null, { rw: true })] },
          { id: 'img', title: 'Image payments:1.4', tone: 'ok', layers: [L('base', 'FROM …21-jre', 'ok'), L('jar', 'COPY app.jar', 'ok')] },
          { id: 'b', title: 'Container B', sub: 'PID 1: java -jar app.jar', layers: [L('ro', 'image layers', 'none'), L('rw', 'writable layer', 'new', null, { rw: true })] },
        ],
        links: [
          { from: 'img', to: 'a', label: 'run', tone: 'ok' },
          { from: 'img', to: 'b', label: 'run', tone: 'ok' },
        ],
      },
      {
        view: 'layers',
        line: 'the app writes /data/ledger.db',
        result: { text: 'the file lands in the writable layer', tone: 'warn' },
        note: 'When the app writes a file, the file goes into the container\'s writable layer. The image itself never changes. This works while the container exists, but the file belongs to this one container.',
        stacks: [{ id: 'c', title: 'Container payments', sub: 'PID 1: java -jar app.jar', layers: [L('ro', 'image layers', 'none', 'read-only'), L('rw', '/data/ledger.db', 'warn', 'writable', { rw: true })] }],
        focus: ['c/rw'],
      },
      {
        view: 'layers',
        line: 'docker rm payments',
        result: { text: 'the file is gone', tone: 'bad' },
        note: 'docker rm deletes the container, and its writable layer goes with it. The file /data/ledger.db is lost. So never keep database files or uploads in the writable layer.',
        stacks: [
          {
            id: 'c',
            title: 'Container payments',
            off: true,
            sub: 'removed',
            layers: [L('ro', 'image layers', 'none', 'still in the image'), L('rw', '/data/ledger.db', 'off', 'deleted', { off: true })],
          },
        ],
        focus: ['c/rw'],
      },
      {
        view: 'layers',
        gap: 64,
        line: 'docker run -v pgdata:/var/lib/postgresql/data postgres:16',
        result: { text: 'the new container finds the same data', tone: 'ok' },
        note: 'A volume is storage that Docker manages outside the container. It is not deleted with the container. A new container can mount the same volume and find the same data. A bind mount is similar, but it maps a folder on your own machine, which is handy during development.',
        stacks: [
          { id: 'old', title: 'Old container', off: true, sub: 'removed', layers: [L('rw', 'writable layer', 'off', null, { off: true })] },
          { id: 'vol', title: 'Volume pgdata', sub: 'managed by Docker', tone: 'ok', layers: [L('db', 'database files', 'ok', 'kept')] },
          { id: 'new', title: 'New container', sub: 'postgres:16', layers: [L('ro', 'image layers', 'none'), L('mnt', 'mount: /var/lib/…', 'ok')] },
        ],
        links: [{ from: 'new/mnt', to: 'vol/db', label: 'mounts', tone: 'ok' }],
        focus: ['vol', 'new/mnt'],
      },
      {
        view: 'layers',
        line: 'docker stop payments   (sends SIGTERM to PID 1)',
        result: { text: 'use the exec form', tone: 'ok' },
        note: 'docker stop sends the SIGTERM signal to PID 1. With the shell form, PID 1 is a shell (/bin/sh), and the shell may not pass the signal on to Java. With the exec form, Java itself is PID 1, so it gets SIGTERM and can shut down cleanly.',
        stacks: [
          {
            id: 'sh',
            title: 'Shell form',
            sub: 'CMD java -jar app.jar',
            tone: 'bad',
            order: 'down',
            layers: [L('p1', 'PID 1: /bin/sh -c', 'warn', 'gets SIGTERM'), L('p7', 'PID 7: java', 'bad', 'not told')],
          },
          { id: 'ex', title: 'Exec form', sub: 'CMD ["java", "-jar", "app.jar"]', tone: 'ok', order: 'down', layers: [L('p1', 'PID 1: java', 'ok', 'gets SIGTERM')] },
        ],
      },
      {
        view: 'timeline',
        line: 'docker stop payments',
        result: { text: 'SIGTERM first, SIGKILL after 10 s', tone: 'warn' },
        note: 'docker stop waits a grace period, 10 seconds by default, and then sends SIGKILL, which ends the process at once. A Java app in exec form gets SIGTERM, finishes its work and exits early. In shell form it never hears SIGTERM and is killed at 10 seconds.',
        axis: { to: 12, unit: ' s', ticks: [0, 2, 4, 6, 8, 10, 12] },
        lanes: [
          { id: 'docker', title: 'docker stop', sub: 'signals to PID 1', segs: [{ from: 0, to: 10, text: 'grace period', tone: 'none' }], marks: [{ at: 0, text: 'SIGTERM', tone: 'warn' }, { at: 10, text: 'SIGKILL', tone: 'bad' }] },
          { id: 'exec', title: 'Exec form', sub: 'Java is PID 1', segs: [{ from: 0, to: 3, text: 'clean shutdown', tone: 'ok' }], marks: [{ at: 3, text: 'exits', tone: 'ok' }] },
          { id: 'shell', title: 'Shell form', sub: 'the shell is PID 1', segs: [{ from: 0, to: 10, text: 'Java keeps running, unaware', tone: 'warn' }], marks: [{ at: 10, text: 'killed', tone: 'bad' }] },
        ],
      },
    ],
  },
  {
    id: 'network',
    label: 'Networking and Compose',
    title: 'Containers on the same network reach each other by service name',
    stage: CtStage,
    frames: [
      {
        view: 'grid',
        cols: 3,
        line: 'docker run -p 8080:8080 payments',
        result: { text: 'only published ports are reachable', tone: 'ok' },
        note: 'Each container has its own private network and IP address. To reach it from outside, you publish a port. -p 8080:8080 connects port 8080 on the host to port 8080 in the container. A port that is not published, like 5432 here, cannot be reached from outside.',
        regions: [{ id: 'host', title: 'Docker host', c: 1, r: 0, cw: 2, rh: 2 }],
        cards: [
          { id: 'cl', c: 0, r: 0, kind: 'user', title: 'Browser', sub: ['localhost:8080'], tone: 'new' },
          { id: 'port', c: 1, r: 0, title: 'host port 8080', sub: ['published'], tone: 'ok' },
          { id: 'app', c: 2, r: 0, kind: 'box', title: 'app', sub: ['listens on 8080'], tone: 'ok' },
          { id: 'db', c: 2, r: 1, kind: 'box', title: 'db', sub: ['5432, not published'], tone: 'none' },
        ],
        links: [
          { from: 'cl', to: 'port', label: '8080', tone: 'ok' },
          { from: 'port', to: 'app', label: '-p', tone: 'ok' },
        ],
      },
      {
        view: 'grid',
        cols: 2,
        gap: 96,
        line: 'SPRING_DATASOURCE_URL=jdbc:postgresql://db:5432/bank',
        result: { text: 'reach the database by its name', tone: 'ok' },
        note: 'On a user-defined network, and in Docker Compose, Docker runs a small DNS server. The app finds the database by its name, db, not by an IP address. Inside a container, localhost means that same container, so localhost:5432 would look for a database inside the app container.',
        regions: [
          { id: 'host', title: 'Docker host', c: 0, r: 0, cw: 2, rh: 2 },
          { id: 'net', title: 'network bank_default: DNS by name', c: 0, r: 0, cw: 2, d: 1 },
        ],
        cards: [
          { id: 'app', c: 0, r: 0, kind: 'box', title: 'app', sub: ['calls db:5432'], tone: 'new' },
          { id: 'db', c: 1, r: 0, kind: 'box', title: 'db', sub: ['Postgres on 5432'], tone: 'ok' },
          { id: 'bad', c: 0, r: 1, title: 'localhost:5432', sub: ['means the app container itself', 'connection refused'], tone: 'bad', badge: 'wrong' },
        ],
        links: [
          { from: 'app', to: 'db', label: 'db:5432', tone: 'ok' },
          { from: 'bad', to: 'app', label: 'points back here', tone: 'bad', dashed: true },
        ],
      },
      {
        view: 'grid',
        cols: 3,
        gap: 80,
        line: 'docker compose up -d',
        result: { text: 'one command starts the whole stack', tone: 'ok' },
        note: 'Docker Compose describes several containers in one YAML file: the services, networks, volumes and environment. One command, docker compose up, builds and starts them all. Compose also creates the network and the volume.',
        regions: [{ id: 'net', title: 'network bank_default', c: 1, r: 0, cw: 2, rh: 3 }],
        cards: [
          { id: 'file', c: 0, r: 1, kind: 'file', title: 'compose.yaml', sub: ['app, db, redis', 'volume pgdata'], tone: 'new' },
          { id: 'app', c: 1, r: 0, kind: 'box', title: 'app', sub: ['build: .', 'port 8080'], tone: 'ok' },
          { id: 'db', c: 1, r: 1, kind: 'box', title: 'db', sub: ['postgres:16', 'healthcheck'], tone: 'ok' },
          { id: 'redis', c: 1, r: 2, kind: 'box', title: 'redis', sub: ['redis:7'], tone: 'ok' },
          { id: 'vol', c: 2, r: 1, kind: 'vol', title: 'pgdata', sub: ['volume', 'database files'], tone: 'ok' },
        ],
        links: [
          { from: 'file', to: 'app', tone: 'new' },
          { from: 'file', to: 'db', tone: 'new' },
          { from: 'file', to: 'redis', tone: 'new' },
          { from: 'db', to: 'vol', label: 'mounts', tone: 'ok' },
        ],
      },
      {
        view: 'timeline',
        line: 'depends_on: db: condition: service_healthy',
        result: { text: 'wait for healthy, not just started', tone: 'ok' },
        note: 'depends_on only controls the start order. The database container can be started while Postgres is still getting ready and refuses connections. Add a healthcheck and condition: service_healthy, so the app starts only when the database is ready. Or make the app retry its connection.',
        axis: { to: 12, unit: ' s', ticks: [0, 3, 6, 9, 12] },
        lanes: [
          { id: 'db', title: 'db container', sub: 'postgres:16', segs: [{ from: 0, to: 6, text: 'getting ready', tone: 'warn' }, { from: 6, to: 12, text: 'accepts connections', tone: 'ok' }], marks: [{ at: 0, text: 'started' }, { at: 6, text: 'healthy', tone: 'ok' }] },
          { id: 'plain', title: 'app, depends_on only', sub: 'starts when db starts', segs: [{ from: 0.5, to: 3, text: 'fails', tone: 'bad' }], marks: [{ at: 3, text: 'connection refused', tone: 'bad', anchor: 'start' }] },
          { id: 'healthy', title: 'app, service_healthy', sub: 'waits for the healthcheck', segs: [{ from: 6, to: 12, text: 'connects', tone: 'ok' }], marks: [{ at: 6, text: 'starts', tone: 'ok' }] },
        ],
      },
    ],
  },
  {
    id: 'multistage',
    label: 'Multi-stage builds',
    title: 'Build with a full JDK and Maven, ship only the JRE and the jar',
    stage: CtStage,
    frames: [
      {
        view: 'layers',
        line: 'FROM maven:3-eclipse-temurin-21   (one stage)',
        result: { text: 'about 700 MB', tone: 'bad' },
        note: 'An image built in one stage keeps everything it used: the JDK, Maven, the source code and all downloaded dependencies. It is large and slow to pull. It also has more software that attackers could use, and it may leak source code or credentials.',
        stacks: [
          {
            id: 'one',
            title: 'Single-stage image',
            tone: 'bad',
            size: '~700 MB',
            layers: [L('from', 'FROM maven:3-eclipse-temurin-21', 'bad', 'JDK + Maven'), L('all', 'COPY . .', 'bad', 'source code'), L('pkg', 'RUN mvn package', 'bad', 'deps + jar')],
          },
        ],
      },
      {
        view: 'layers',
        line: 'COPY --from=build /src/target/payments.jar app.jar',
        result: { text: 'only the jar is carried over', tone: 'ok' },
        note: 'A multi-stage Dockerfile has several FROM lines. The first stage builds the jar with the JDK and Maven. The second stage starts from a small JRE image and copies in only the jar, with COPY --from=build.',
        gap: 104,
        stacks: [
          {
            id: 'build',
            title: 'Stage 1: build',
            layers: [L('from', 'FROM maven:3-eclipse-temurin-21', 'none'), L('pom', 'COPY pom.xml .', 'none'), L('deps', 'RUN mvn dependency:go-offline', 'none'), L('src', 'COPY src ./src', 'none'), L('pkg', 'RUN mvn package', 'new', 'app.jar')],
          },
          { id: 'run', title: 'Stage 2: runtime', tone: 'ok', layers: [L('from', 'FROM eclipse-temurin:21-jre', 'ok'), L('copy', 'COPY --from=build', 'ok', 'app.jar')] },
        ],
        links: [{ from: 'build/pkg', to: 'run/copy', label: 'only app.jar', tone: 'ok' }],
        focus: ['build/pkg', 'run/copy'],
      },
      {
        view: 'layers',
        line: 'docker images payments',
        result: { text: 'about 200 MB', tone: 'ok' },
        note: 'Docker throws the build stage away. The final image holds only the JRE, the jar and your settings, usually 150 to 250 MB. Add a non-root user and the exec-form ENTRYPOINT. Add a HEALTHCHECK only if Kubernetes probes do not check the app.',
        gap: 64,
        stacks: [
          { id: 'build', title: 'Stage 1: build', off: true, sub: 'thrown away', layers: [L('jdk', 'JDK, Maven, source', 'off', null, { off: true })] },
          {
            id: 'run',
            title: 'Final image',
            tone: 'ok',
            size: '~200 MB',
            layers: [L('from', 'FROM eclipse-temurin:21-jre', 'ok'), L('user', 'RUN useradd … app', 'ok'), L('copy', 'COPY --from=build app.jar', 'ok'), L('usr', 'USER app', 'ok', 'not root'), L('entry', 'ENTRYPOINT ["java", …]', 'ok', 'exec form')],
          },
        ],
      },
      {
        view: 'layers',
        line: 'java -Djarmode=tools -jar app.jar extract --layers',
        result: { text: 'only the top layer changes', tone: 'ok' },
        note: 'Spring Boot has shortcuts. A layered jar splits the app into layers, so the large dependency layer stays cached and only your small code layer changes. mvn spring-boot:build-image uses Cloud Native Buildpacks and needs no Dockerfile. Jib builds an image without a Docker daemon.',
        gap: 64,
        stacks: [
          {
            id: 'lay',
            title: 'Layered jar image',
            layers: [L('dep', 'dependencies', 'ok', 'rarely changes'), L('load', 'spring-boot-loader', 'ok'), L('snap', 'snapshot-dependencies', 'ok'), L('app', 'application', 'warn', 'changes often')],
          },
          { id: 'tools', title: 'No Dockerfile needed', order: 'down', layers: [L('bp', 'spring-boot:build-image', 'new', 'Buildpacks'), L('jib', 'Jib', 'new', 'no daemon')] },
        ],
      },
    ],
  },
];
