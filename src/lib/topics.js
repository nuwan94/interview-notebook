import { IcSparkles, IcBlocks, IcBookOpen, IcCloud, IcGitBranch, IcCoffee, IcContainer, IcDatabase, IcLayers, IcLeaf, IcNetwork, IcShieldCheck } from '../components/icons.jsx';

// Home-page card details for the top-level topics (the `topic:` front matter of lessons, first part).
// Sub-topics get a generated summary from their lesson titles. Unknown topics fall back to a generic icon.
const TOPICS = {
  Fundamentals: { image: 'fundamentals', icon: IcBlocks, blurb: 'Object-oriented design, SOLID and design patterns, plus data structures, sorting, searching and the coding interview patterns: the vocabulary every interview starts with.' },
  Java: { image: 'java', icon: IcCoffee, blurb: 'The language and platform: strings, exceptions, generics, collections, streams, the JVM and garbage collection, troubleshooting a running JVM, concurrency, build tools.' },
  Databases: { image: 'databases', icon: IcDatabase, blurb: 'SQL and NoSQL, normalisation, ACID and BASE, transactions and caching with Redis.' },
  Security: { image: 'security', icon: IcShieldCheck, blurb: 'Cryptography, authentication and authorisation, OAuth 2.0, OpenID Connect and JWT.' },
  Microservices: { image: 'microservices', icon: IcNetwork, blurb: 'Distributed systems, decomposition and migration, communication, resilience, state, sagas, event sourcing and messaging.' },
  Containers: { image: 'containers', icon: IcContainer, blurb: 'Docker, Compose, Dev Containers, Kubernetes, local clusters (minikube, kind) and OpenShift.' },
  'CI/CD': { image: 'cicd', icon: IcGitBranch, blurb: 'Pipelines from commit to production, quality gates, branching, deployment strategies and release management.' },
  Cloud: { image: 'cloud', icon: IcCloud, blurb: 'Cloud models, regions and zones, AWS services, networking, identity, managed data, serverless and cost.' },
  'Full stack': { image: 'fullstack', icon: IcLayers, blurb: 'JavaScript and TypeScript, React and Redux, Node.js and Express: the browser and server side of a full-stack application.' },
  'AI engineering': { image: 'ai', icon: IcSparkles, blurb: 'How language models work, and how to build reliable software with them.' },
  Spring: { image: 'spring', icon: IcLeaf, blurb: 'Spring Core, Boot, MVC, Data, Security, testing, caching, observability, Cloud and messaging.' },
};

// aurora colours for each top-level topic (the same ones painted into public/images/topics/*.svg)
const AURORA = {
  fundamentals: ['#8b5cf6', '#22d3ee', '#f472b6'],
  java: ['#f97316', '#ec4899', '#6366f1'],
  databases: ['#06b6d4', '#3b82f6', '#8b5cf6'],
  security: ['#10b981', '#06b6d4', '#6366f1'],
  microservices: ['#8b5cf6', '#ec4899', '#22d3ee'],
  containers: ['#0ea5e9', '#6366f1', '#14b8a6'],
  cicd: ['#22c55e', '#06b6d4', '#a855f7'],
  cloud: ['#38bdf8', '#818cf8', '#f0abfc'],
  fullstack: ['#f59e0b', '#ef4444', '#8b5cf6'],
  spring: ['#22c55e', '#84cc16', '#06b6d4'],
  ai: ['#6366f1', '#22d3ee', '#a3e635'],
};
const FALLBACK = ['#8b5cf6', '#22d3ee', '#f472b6'];
/** CSS variables for the aurora glow of a topic; a sub-topic uses its parent's colours, shuffled by its name so siblings differ. */
export function topicAurora(node) {
  const root = TOPICS[node.path.split(' / ')[0]]?.image;
  const c = AURORA[root] || FALLBACK;
  const n = node.path.includes(' / ') ? [...node.name].reduce((h, ch) => h + ch.charCodeAt(0), 0) % 3 : 0;
  const [a, b, d] = [c[n % 3], c[(n + 1) % 3], c[(n + 2) % 3]];
  return { '--a1': a, '--a2': b, '--a3': d };
}

export const topicIcon = (node) => TOPICS[node.path.split(' / ')[0]]?.icon || IcBookOpen;
/** Illustration for a top-level topic card (files in public/images/topics), or '' for sub-topics and unknown topics. */
export const topicImage = (node) => (node.path.includes(' / ') ? '' : TOPICS[node.name]?.image || '');
export const topicBlurb = (node) => TOPICS[node.name]?.blurb || '';
