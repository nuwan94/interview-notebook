// A pipeline run drawn the way CI tools show it: one column per stage, the jobs of a stage stacked inside it,
// each job with its state (passed, failed, running, waiting, skipped, manual, or not in this pipeline).
// Stages are joined by a chevron in the gap between columns. A `needs` link between jobs in neighbouring
// columns runs through that gap; a link that skips a column goes down to a lane under the cards and enters the
// target from below, so no arrow ever crosses a card. An optional `post` row shows Jenkins post actions.
//
// Frame: { line, result: { text, tone }, stages: [{ name, jobs: [{ id, name, sub, state }] }],
//          links: [{ from, to, label }], post: { title, items: [{ id, name, sub, state }] }, focus: [jobId], note }
import './CicdRunStage.css';

const PAD = 16;
const COL_W = 136;
const GAP = 30;
const HEAD_Y = 14; // top of the column header
const CARD = { y0: 56, h: 46, step: 56, inset: 8 };
const HEAD = 9; // arrowhead length
const STATE = {
  pass: { tone: 'ok', word: 'passed' },
  fail: { tone: 'bad', word: 'failed' },
  run: { tone: 'new', word: 'running' },
  wait: { tone: 'none', word: 'waiting' },
  skip: { tone: 'skip', word: 'skipped' },
  manual: { tone: 'warn', word: 'manual' },
  off: { tone: 'off', word: 'not in this pipeline' },
};
const COLOR = { ok: 'var(--color-ok)', bad: 'var(--color-bad)', warn: 'var(--color-warn)', new: 'var(--color-pen)', none: '#7b8697', skip: '#9aa6b8', off: '#b9c3d1' };

function Glyph({ state, x, y }) {
  const c = COLOR[STATE[state]?.tone || 'none'];
  const common = { stroke: c, strokeWidth: 2, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' };
  return (
    <g>
      <circle cx={x} cy={y} r="8" fill="#fff" stroke={c} strokeWidth="1.75" />
      {state === 'pass' && <path d={`M${x - 3.5} ${y}l2.5 2.6 4.6-5`} {...common} />}
      {state === 'fail' && <path d={`M${x - 3} ${y - 3}l6 6m0-6l-6 6`} {...common} />}
      {state === 'run' && <circle cx={x} cy={y} r="3.4" fill={c} className="cicdrun-pulse" />}
      {state === 'wait' && <path d={`M${x} ${y - 4}v4l2.6 1.8`} {...common} strokeWidth="1.6" />}
      {state === 'skip' && <path d={`M${x - 3.5} ${y}h7`} {...common} />}
      {state === 'manual' && <path d={`M${x - 2.4} ${y - 3.6}l5.6 3.6-5.6 3.6z`} fill={c} stroke="none" />}
      {state === 'off' && <path d={`M${x - 3.5} ${y}h7`} {...common} strokeDasharray="2 2" />}
    </g>
  );
}

function JobCard({ job, x, y, w, focus, dim, isNew }) {
  const st = STATE[job.state] || STATE.wait;
  return (
    <g className={isNew ? 'g-pop' : ''} opacity={dim ? 0.4 : 1}>
      <rect x={x} y={y} width={w} height={CARD.h} rx="7" className={`cicdrun-card is-${st.tone} ${focus ? 'is-focus' : ''}`} />
      <text x={x + 9} y={y + 19} className={`cicdrun-name ${job.state === 'off' ? 'is-off' : ''}`}>{job.name}</text>
      <text x={x + 9} y={y + 35} className="cicdrun-sub">{job.sub || st.word}</text>
      <Glyph state={job.state} x={x + w - 13} y={y + 14} />
    </g>
  );
}

export function CicdRunStage({ frames, index, label }) {
  const f = frames[index];
  const prev = index > 0 ? frames[index - 1] : null;
  const cols = Math.max(...frames.map((x) => x.stages.length));
  const rows = Math.max(...frames.map((x) => Math.max(...x.stages.map((s) => s.jobs.length))));
  // reserve the lane under the cards only when some frame has a link that skips a column
  const colOf = (fr, id) => fr.stages.findIndex((s) => s.jobs.some((j) => j.id === id));
  const anyLane = frames.some((x) => (x.links || []).some((l) => colOf(x, l.to) - colOf(x, l.from) !== 1));
  const anyPost = frames.some((x) => x.post);
  const contentW = cols * COL_W + (cols - 1) * GAP;
  const W = Math.max(640, contentW + 2 * PAD);
  const x0 = (W - contentW) / 2;
  const colBottom = CARD.y0 + rows * CARD.step + 2;
  const laneY = colBottom + 16;
  const postY = colBottom + (anyLane ? 34 : 14);
  const H = postY + (anyPost ? 84 : 0) + 4;
  const focus = new Set(f.focus || []);
  const hasFocus = focus.size > 0;
  const colX = (i) => x0 + i * (COL_W + GAP);

  // where each job card sits
  const at = {};
  f.stages.forEach((s, ci) => s.jobs.forEach((j, ri) => (at[j.id] = { ci, ri, x: colX(ci) + CARD.inset, y: CARD.y0 + ri * CARD.step })));
  const cardW = COL_W - 2 * CARD.inset;
  const before = new Map();
  if (prev) prev.stages.forEach((s) => s.jobs.forEach((j) => before.set(j.id, j.state)));
  const prevLinks = new Set((prev?.links || []).map((l) => `${l.from}>${l.to}`));

  return (
    <div className="g-stage cicdrun-stage">
      <div className="cicdrun-bar">
        {f.line && <code className="cicdrun-line">{f.line}</code>}
        {f.result && (
          <span className="cicdrun-result" style={{ background: COLOR[f.result.tone] || COLOR.new }}>
            {f.result.text}
          </span>
        )}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="g-svg" preserveAspectRatio="xMidYMid meet">
        <defs>
          {['ok', 'new', 'warn', 'none'].map((k) => (
            <marker key={k} id={`cicdrun-arrow-${k}`} viewBox="0 0 10 10" refX="0" refY="5" markerWidth={HEAD} markerHeight={HEAD} markerUnits="userSpaceOnUse" orient="auto">
              <path d="M0 1L10 5L0 9z" fill={COLOR[k]} />
            </marker>
          ))}
        </defs>

        {/* stage columns, with a chevron between neighbours */}
        {f.stages.map((s, ci) => {
          const x = colX(ci);
          return (
            <g key={`col-${ci}`}>
              <rect x={x} y={HEAD_Y} width={COL_W} height={colBottom - HEAD_Y} rx="10" className="cicdrun-col" />
              <text x={x + COL_W / 2} y={HEAD_Y + 22} textAnchor="middle" className="cicdrun-stage-name">{s.name}</text>
              {ci < f.stages.length - 1 && (
                <path d={`M${x + COL_W + 9} ${HEAD_Y + 10}l8 7-8 7`} className="cicdrun-chevron" />
              )}
            </g>
          );
        })}

        {/* jobs */}
        {f.stages.map((s) =>
          s.jobs.map((j) => {
            const p = at[j.id];
            const changed = !before.has(j.id) || before.get(j.id) !== j.state;
            return (
              <JobCard key={j.id} job={j} x={p.x} y={p.y} w={cardW} focus={focus.has(j.id)} dim={hasFocus && !focus.has(j.id)} isNew={changed} />
            );
          }),
        )}

        {/* needs links */}
        {(f.links || []).map((l) => {
          const a = at[l.from];
          const b = at[l.to];
          if (!a || !b) return null;
          const tone = l.tone || 'new';
          let d;
          let lx;
          let ly;
          if (b.ci === a.ci + 1) {
            // neighbouring columns: through the gap, right edge to left edge
            const x1 = a.x + cardW + 1;
            const y1 = a.y + CARD.h / 2;
            const x2 = b.x - 1 - HEAD;
            const y2 = b.y + CARD.h / 2;
            d = `M${x1} ${y1} C${x1 + 14} ${y1} ${x2 - 14} ${y2} ${x2} ${y2}`;
            lx = (x1 + x2) / 2;
            ly = Math.min(y1, y2) - 6;
          } else {
            // skips a column: down to the lane under the cards, along it, and up into the target from below
            const x1 = a.x + cardW / 2;
            const y1 = a.y + CARD.h + 1;
            const x2 = b.x + cardW / 2;
            const y2 = b.y + CARD.h + 1 + HEAD;
            d = `M${x1} ${y1} V${laneY - 8} Q${x1} ${laneY} ${x1 + 8} ${laneY} H${x2 - 8} Q${x2} ${laneY} ${x2} ${laneY - 8} V${y2}`;
            lx = (x1 + x2) / 2;
            ly = laneY - 6;
          }
          const isNew = !prevLinks.has(`${l.from}>${l.to}`);
          return (
            <g key={`${l.from}>${l.to}`} className={`g-edge ${isNew ? 'is-new' : ''}`}>
              <path d={d} pathLength="1" className="g-edge-line" stroke={COLOR[tone]} fill="none" markerEnd={`url(#cicdrun-arrow-${tone})`} />
              {l.label && (
                <text x={lx} y={ly} textAnchor="middle" className="cicdrun-link-label" fill={COLOR[tone]}>{l.label}</text>
              )}
            </g>
          );
        })}

        {/* post section (Jenkins): runs after the stages, whatever happened */}
        {f.post && (
          <g>
            <rect x={x0} y={postY} width={contentW} height={78} rx="10" className="cicdrun-post" />
            <text x={x0 + 12} y={postY + 20} className="cicdrun-post-title">{f.post.title}</text>
            {f.post.items.map((it, i) => {
              const w = 200;
              const x = x0 + 12 + i * (w + 12);
              const changed = !prev?.post?.items.some((p) => p.id === it.id && p.state === it.state);
              return <JobCard key={it.id} job={it} x={x} y={postY + 26} w={w} isNew={changed} />;
            })}
          </g>
        )}
      </svg>
    </div>
  );
}
