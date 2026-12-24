// Models behind the container demos.

/* ---------- Dockerfile ---------- */
export const STEPS = {
  pom: ['COPY pom.xml .', 1, 'pom'],
  src: ['COPY src ./src', 1, 'code'],
  deps: ['RUN mvn dependency:go-offline', 180, null],
  build: ['RUN mvn package', 40, null],
};
/** Rebuild from the first step whose input changed. */
export function rebuild(order, changed) {
  const at = (id) => order.indexOf(id);
  const problem = at('deps') < at('pom') ? 'The download needs pom.xml first.' : at('build') < at('src') || at('build') < at('pom') ? 'The build needs the code and pom.xml first.' : null;
  const first = changed === null ? order.length : order.findIndex((id) => STEPS[id][2] === changed);
  return { problem, first, seconds: order.slice(first).reduce((s, id) => s + STEPS[id][1], 0) };
}

/** Heap at its maximum plus everything else the JVM needs, in MB. */
export const NON_HEAP = 260;
export function jvm(limit, percent) {
  const heap = Math.round((limit * percent) / 100);
  return { heap, total: heap + NON_HEAP, killed: heap + NON_HEAP > limit };
}

/** Compose start order. The database needs `ready` seconds, the app boots for 3 s and then connects. */
export function compose({ ready, healthy, retry }) {
  const start = healthy ? ready : 1;
  const first = start + 3;
  if (first >= ready) return { start, first, connected: first };
  return { start, first, connected: retry ? ready : null };
}

/** Ways to reach the database container. ports: "5433:5432" */
export function connect(from, host, port) {
  if (from === 'app') return host === 'db' ? (port === 5432 ? 'ok' : 'wrongPort') : 'self';
  return host === 'db' ? 'noName' : port === 5433 ? 'ok' : 'notPublished';
}

/** Kubernetes puts pods on nodes by their requests. 3 nodes of 8 GB. */
export function schedule(pods, request, use) {
  const nodes = [0, 0, 0];
  let pending = 0;
  for (let i = 0; i < pods; i++) {
    const free = nodes.map((n) => 8 - n * request);
    const best = free.indexOf(Math.max(...free));
    if (free[best] >= request) nodes[best] += 1; else pending += 1;
  }
  return { nodes, pending, full: nodes.filter((n) => n * use > 8).length };
}

/** Image name and what was done with it on the laptop. */
export function podImage({ loaded, latest, never }) {
  const policy = never ? 'IfNotPresent' : latest ? 'Always' : 'IfNotPresent';
  return { policy, ok: loaded && policy !== 'Always' };
}

/** Is a service in minikube reachable from the laptop? */
export function reach(type, helper) {
  if (helper === 'forward') return 'ok';
  if (helper === 'tunnel') return type === 'LoadBalancer' ? 'ok' : 'tunnelOnlyLb';
  if (helper === 'service') return type === 'ClusterIP' ? 'noNodePort' : 'ok';
  return { ClusterIP: 'inside', NodePort: 'hidden', LoadBalancer: 'pending' }[type];
}
