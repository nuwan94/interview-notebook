import { Arrow, Bar, Card, HEAD, Markers, SrList, toneOf, useMarkerId } from './MsStageKit.jsx';
import './OutboxStage.css';

// Transactional outbox: the transfer service, its database drawn as two tables (transfers and outbox, each row
// with its sent flag), the relay, the broker topic with its messages, and the consumer with the ids it has seen.
// Every arrow runs in a free corridor between columns; the separate publish of step one goes over the database.
//
// Frame: { line, result, svc: { lines, tone, badge }, txn: bool, transfers: [{ text, tone }],
//          outbox: [{ text, sent, tone }], relay: { lines, tone } | null, broker: { msgs: [{ text, tone }], tone, badge },
//          consumer: { lines, tone, badge } | null, arrows: { key: tone }, note }
// arrow keys: svc-transfers, svc-outbox, svc-broker, relay-outbox, relay-broker, broker-consumer

const W = 680;
const H = 322;
const SVC = { x: 14, y: 82, w: 136, h: 120 };
const DB = { x: 176, y: 36, w: 222, h: 272 };
const TX = { x: 188, y: 72, w: 198, row: 24 };
const OB = { x: 188, y: 176, w: 198, row: 24 };
const RELAY = { x: 440, y: 196, w: 96, h: 70 };
const BROKER = { x: 552, y: 36, w: 116, h: 124 };
const CONS = { x: 552, y: 196, w: 116, h: 112 };

function Table({ t, title, head, rows, empty }) {
  return (
    <g>
      <text x={t.x} y={t.y - 8} className="outbox-table-title">{title}</text>
      <rect x={t.x} y={t.y} width={t.w} height={t.row} className="outbox-th" />
      <text x={t.x + 8} y={t.y + 16} className="outbox-head">{head[0]}</text>
      <text x={t.x + t.w - 8} y={t.y + 16} textAnchor="end" className="outbox-head">{head[1]}</text>
      {rows.length === 0 && (
        <text x={t.x + 8} y={t.y + t.row + 17} className="mskit-small">{empty}</text>
      )}
      {rows.map((r, i) => (
        <g key={r.text + i} className="g-pop">
          <rect x={t.x} y={t.y + t.row * (i + 1)} width={t.w} height={t.row} className={`mskit-cell is-${toneOf(r.tone)}`} />
          <text x={t.x + 8} y={t.y + t.row * (i + 1) + 16} className="outbox-cell">{r.text}</text>
          {r.sent != null && (
            <text x={t.x + t.w - 8} y={t.y + t.row * (i + 1) + 16} textAnchor="end" className={`outbox-flag ${r.sent ? 'is-sent' : ''}`}>
              {r.sent ? 'sent' : 'unsent'}
            </text>
          )}
        </g>
      ))}
    </g>
  );
}

export function OutboxStage({ frames, index, label }) {
  const mid = useMarkerId();
  const f = frames[index];
  const prev = index > 0 ? frames[index - 1] : null;
  const arrows = f.arrows || {};
  const was = prev?.arrows || {};

  const geo = {
    'svc-transfers': { d: `M${SVC.x + SVC.w + 1} ${TX.y + 24} H${TX.x - 1 - HEAD}`, lx: 163, ly: TX.y + 16 },
    'svc-outbox': { d: `M${SVC.x + SVC.w + 1} ${OB.y + 24} H${OB.x - 1 - HEAD}`, lx: 163, ly: OB.y + 16 },
    // the risky second step: over the top of the database to the broker
    'svc-broker': {
      d: `M${SVC.x + SVC.w / 2} ${SVC.y - 1} V16 H${BROKER.x + 30} V${BROKER.y - 1 - HEAD}`,
      lx: (DB.x + DB.x + DB.w) / 2,
      ly: 31,
      label: 'publish (separate step)',
    },
    'relay-outbox': { d: `M${RELAY.x - 1} ${RELAY.y + 30} H${DB.x + DB.w + 1 + HEAD}`, lx: (DB.x + DB.w + RELAY.x) / 2, ly: RELAY.y + 22, label: 'poll' },
    'relay-broker': { d: `M${RELAY.x + RELAY.w / 2} ${RELAY.y - 1} V${BROKER.y + 70} H${BROKER.x - 1 - HEAD}`, lx: RELAY.x + RELAY.w / 2 + 6, ly: RELAY.y - 14, label: 'publish' },
    'broker-consumer': { d: `M${BROKER.x + BROKER.w / 2} ${BROKER.y + BROKER.h + 1} V${CONS.y - 1 - HEAD}`, lx: BROKER.x + BROKER.w / 2 + 8, ly: BROKER.y + BROKER.h + 22, label: '' },
  };

  return (
    <div className="g-stage">
      <Bar line={f.line} result={f.result} />
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="g-svg" preserveAspectRatio="xMidYMid meet">
        <Markers id={mid} />

        <Card {...SVC} title="Transfer service" lines={f.svc.lines} tone={f.svc.tone} badge={f.svc.badge} />

        <rect x={DB.x} y={DB.y} width={DB.w} height={DB.h} rx="10" className={`mskit-panel ${f.txn ? 'is-ok' : ''}`} />
        <text x={DB.x + 12} y={DB.y + 20} className="mskit-panel-title">Database</text>
        {f.txn && (
          <text x={DB.x + DB.w - 10} y={DB.y + 20} textAnchor="end" className="outbox-txn">one transaction</text>
        )}
        <Table t={TX} title="transfers" head={['id, amount', '']} rows={f.transfers} empty="(no rows)" />
        <Table t={OB} title="outbox" head={['event', 'status']} rows={f.outbox || []} empty="(no outbox table yet)" />

        {f.relay && <Card {...RELAY} title="Outbox relay" lines={f.relay.lines} tone={f.relay.tone} isNew={!prev?.relay} />}

        <Card {...BROKER} title="Broker" lines={['topic: transfers']} tone={f.broker.tone} badge={f.broker.badge} />
        {f.broker.msgs.map((m, i) => (
          <g key={m.text + i} className="g-pop">
            <rect x={BROKER.x + 10} y={BROKER.y + 50 + i * 26} width={BROKER.w - 20} height="22" rx="3" className={`mskit-cell is-${toneOf(m.tone)}`} />
            <text x={BROKER.x + 16} y={BROKER.y + 65 + i * 26} className="outbox-cell">{m.text}</text>
          </g>
        ))}

        {f.consumer && <Card {...CONS} title="Notification" lines={f.consumer.lines} tone={f.consumer.tone} badge={f.consumer.badge} isNew={!prev?.consumer} />}

        {Object.entries(arrows).map(([k, tone]) => {
          const g = geo[k];
          return <Arrow key={k} mid={mid} d={g.d} tone={tone} isNew={was[k] !== tone} label={g.label} lx={g.lx} ly={g.ly} dashed={tone === 'bad'} />;
        })}
      </svg>
      <SrList
        items={[
          `Transfer service: ${f.svc.lines.join(', ')}`,
          `transfers table: ${f.transfers.map((r) => r.text).join('; ') || 'empty'}`,
          `outbox table: ${(f.outbox || []).map((r) => `${r.text} (${r.sent ? 'sent' : 'unsent'})`).join('; ') || 'none'}`,
          `broker: ${f.broker.msgs.map((m) => m.text).join('; ') || 'empty'}`,
          f.consumer ? `Notification service: ${f.consumer.lines.join(', ')}` : null,
        ]}
      />
    </div>
  );
}
