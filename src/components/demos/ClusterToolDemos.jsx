import { useEffect, useState } from 'react';
import { podImage, reach, schedule } from '../../sim/containers.js';
import { LiveCode } from './LiveCode.jsx';
import { LiveChoice, LiveDemo, LiveSlider, LiveStats, LiveToggle } from './LiveDemo.jsx';
import './ContainerDemos.css';

/** A small controller that keeps the wanted number of pods alive. */
export function KeepThemAlive() {
  const [want, setWant] = useState(3);
  const [s, setS] = useState({ pods: [{ id: 1, up: true }, { id: 2, up: true }, { id: 3, up: true }], next: 4, log: null });
  const [on, setOn] = useState(true);

  useEffect(() => {
    if (!on) return undefined;
    const t = setInterval(() => setS((x) => {
      if (x.pods.some((p) => !p.up)) return { ...x, pods: x.pods.map((p) => ({ ...p, up: true })) };
      if (x.pods.length < want) return { pods: [...x.pods, { id: x.next, up: false }], next: x.next + 1, log: `Wanted ${want}, found ${x.pods.length}. Starting one more.` };
      if (x.pods.length > want) return { ...x, pods: x.pods.slice(0, -1), log: `Wanted ${want}, found ${x.pods.length}. Stopping one.` };
      return x;
    }), 900);
    return () => clearInterval(t);
  }, [on, want]);

  return (
    <LiveDemo label="Keep them alive: delete pods from a Deployment">
      <p><b>Press a pod to delete it.</b> Try to get rid of all of them.</p>
      <div className="dk-pods">{s.pods.map((p) => <button key={p.id} type="button" className={p.up ? undefined : 'is-new'} onClick={() => setS({ ...s, pods: s.pods.filter((q) => q.id !== p.id), log: null })}>pod {p.id}<small>{p.up ? 'running' : 'starting'}</small></button>)}</div>
      <LiveSlider label="replicas" value={want} min={0} max={6} step={1} onChange={setWant} />
      <p className="live-verdict" aria-live="polite">{!on && s.pods.length !== want ? <b className="live-tag is-bad">Nobody compares any more, so nothing comes back.</b> : s.log ?? (s.pods.length === want ? `Wanted ${want}, found ${want}. Nothing to do.` : 'One is missing…')}</p>
      <LiveToggle on={!on} onChange={(v) => setOn(!v)}>Switch off the controller</LiveToggle>
      <p className="live-small">You never say “start a pod”. You say how many you want, and a loop keeps it true.</p>
    </LiveDemo>
  );
}

/** Requests decide where pods go. Real use decides what happens then. */
export function AskForRoom() {
  const [pods, setPods] = useState(8);
  const [request, setRequest] = useState(1);
  const [use, setUse] = useState(3);
  const r = schedule(pods, request, use);
  const wasted = r.nodes.reduce((s, n) => s + n * Math.max(0, request - use), 0);

  return (
    <LiveDemo label="Ask for room: requests and real memory use">
      <p><b>Three nodes with 8 GB each. Kubernetes places pods by what they ask for, not by what they use.</b></p>
      <div className="dk-nodes">{r.nodes.map((n, i) => { const full = n * use > 8; return <div key={i}><div className={full ? 'is-bad' : undefined}><i style={{ height: `${Math.min(100, (n * use * 100) / 8)}%` }} /><span style={{ bottom: `${Math.min(100, (n * request * 100) / 8)}%` }} /></div><b>{n} {n === 1 ? 'pod' : 'pods'}</b><small>uses {n * use} of 8 GB</small></div>; })}</div>
      <LiveSlider label="Pods" value={pods} min={1} max={16} step={1} onChange={setPods} />
      <LiveSlider label="Each asks for" value={request} show={`${request} GB`} min={0.5} max={6} step={0.5} onChange={setRequest} />
      <LiveSlider label="Each really uses" value={use} show={`${use} GB`} min={0.5} max={6} step={0.5} onChange={setUse} />
      <p className="live-verdict" aria-live="polite">{r.full ? <b className="live-tag is-bad">{r.full === 1 ? 'One node has' : `${r.full} nodes have`} no memory left, so pods get killed. They asked for less than they use.</b> : r.pending ? <b className="live-tag is-warn">{r.pending} {r.pending === 1 ? 'pod stays' : 'pods stay'} Pending. No node has that much unreserved room{wasted ? ', although much of it is not used' : ''}.</b> : wasted >= 8 ? <b className="live-tag is-warn">All run, but {wasted} GB are reserved for nobody.</b> : <b className="live-tag is-ok">All pods run, and the nodes have room.</b>}</p>
      <p className="live-small">Filled: really used. Line: reserved by requests.</p>
    </LiveDemo>
  );
}

const REACH = {
  ok: ['ok', 'Your browser gets an answer.'],
  inside: ['bad', 'ClusterIP is only for calls inside the cluster.'],
  hidden: ['bad', 'The port is open on the node. But the node is hidden behind Docker or a virtual machine.'],
  pending: ['bad', 'EXTERNAL-IP stays <pending>. A cloud would create a load balancer here, and your laptop has none.'],
  tunnelOnlyLb: ['bad', 'The tunnel gives an address only to services of type LoadBalancer.'],
  noNodePort: ['warn', 'This service has no node port. minikube can only open a temporary way in for it, with the terminal kept open.'],
};
/** A service that runs well, and a browser that cannot see it. */
export function NoWayIn() {
  const [type, setType] = useState('LoadBalancer');
  const [helper, setHelper] = useState('none');
  const [tone, text] = REACH[reach(type, helper)];

  return (
    <LiveDemo label="No way in: a service in minikube">
      <p><b>The pods are running, but your browser finds nothing.</b> Find a way in for each type.</p>
      <LiveChoice label="Service type" options={['ClusterIP', 'NodePort', 'LoadBalancer'].map((t) => [t, t])} value={type} onChange={setType} />
      <LiveChoice label="You run" options={[['none', 'Nothing'], ['service', 'minikube service'], ['tunnel', 'minikube tunnel'], ['forward', 'kubectl port-forward']]} value={helper} onChange={setHelper} />
      <div className={`dk-way is-${tone}`} aria-hidden="true"><b>browser</b><i /><b>service</b></div>
      <p className="live-verdict" aria-live="polite"><b className={`live-tag is-${tone}`}>{text}</b></p>
      <p className="live-small">Shown for the Docker driver on Windows and macOS.</p>
    </LiveDemo>
  );
}

/** ErrImagePull for an image that you just built. */
export function ImageIsMissing() {
  const [loaded, setLoaded] = useState(false);
  const [latest, setLatest] = useState(true);
  const [never, setNever] = useState(false);
  const [ran, setRan] = useState(false);
  const r = podImage({ loaded, latest, never });
  const set = (fn) => (v) => { fn(v); setRan(false); };
  const tag = latest ? 'latest' : 'dev';

  return (
    <LiveDemo label="Image is missing: a local image in kind">
      <p><b><code>docker images</code> shows your new image. Kubernetes says it cannot find it.</b> Make the pod start.</p>
      <LiveCode label="What you have" lines={[[`docker build -t payments:${tag} .`], [`kind load docker-image payments:${tag}`, loaded ? 'ok' : 'off', loaded ? '' : 'not done'], [`image: payments:${tag}`], [`imagePullPolicy: ${r.policy}`, r.policy === 'Always' ? 'warn' : undefined, never ? '' : 'the default']]} />
      <button type="button" className="btn primary" onClick={() => setRan(true)}>Start the pod</button>
      <p className="live-verdict" aria-live="polite">{ran && (r.ok ? <b className="live-tag is-ok">Running. The image is on the node, and Kubernetes may use it.</b> : !loaded ? <b className="live-tag is-bad">ErrImagePull. The node is a container with its own images. It cannot see those of your laptop.</b> : <b className="live-tag is-bad">ErrImagePull. The image is on the node, but the tag latest makes Kubernetes ask a registry.</b>)}</p>
      <LiveToggle on={loaded} onChange={set(setLoaded)}>Load the image into kind</LiveToggle>
      <LiveToggle on={!latest} onChange={(v) => set(setLatest)(!v)}>Use the tag dev</LiveToggle>
      <LiveToggle on={never} onChange={set(setNever)}>Set IfNotPresent</LiveToggle>
    </LiveDemo>
  );
}

/** An image that needs root meets restricted-v2. */
export function NotAsRoot() {
  const [port, setPort] = useState(80);
  const [group, setGroup] = useState(false);
  const [where, setWhere] = useState('docker');
  const uid = where === 'docker' ? 0 : 1000650000;
  const portOk = where === 'docker' || port > 1024;
  const writeOk = where === 'docker' || group;
  const ok = portOk && writeOk;

  return (
    <LiveDemo label="Not as root: one image in two places">
      <p><b>This image runs well on your laptop.</b> Now start it on OpenShift, and repair it.</p>
      <LiveChoice label="Run it on" options={[['docker', 'Your laptop'], ['openshift', 'OpenShift']]} value={where} onChange={setWhere} />
      <LiveCode label="Start" lines={[[`user id ${uid}`, uid ? 'warn' : undefined, uid ? 'random, not root' : 'root'], [`listen on port ${port}`, portOk ? 'ok' : 'bad', portOk ? '' : 'Permission denied'], ['write /app/cache/data.tmp', writeOk ? 'ok' : 'bad', writeOk ? '' : 'Permission denied']]} />
      <p className="live-verdict" aria-live="polite">{where === 'docker' ? 'root may do everything, so nobody sees the problem here.' : ok ? <b className="live-tag is-ok">Running, with any user id. The image does not need root any more.</b> : <b className="live-tag is-bad">CrashLoopBackOff. OpenShift gives the container a random user, and that user may do little.</b>}</p>
      <LiveToggle on={port === 8080} onChange={(v) => setPort(v ? 8080 : 80)}>Listen on port 8080</LiveToggle>
      <LiveToggle on={group} onChange={setGroup}>Let group 0 write to /app</LiveToggle>
    </LiveDemo>
  );
}
