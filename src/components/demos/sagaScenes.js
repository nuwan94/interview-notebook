// Frame data for the Saga walk-through, drawn by MsBoardStage: services as cards, the orchestrator's saved
// state, the commands and replies as labelled arrows, and the broker for the choreographed version.

import { MsBoardStage } from './MsBoardStage.jsx';

const orch = (lines, tone = 'new', badge) => ({ id: 'o', x: 20, y: 105, w: 180, title: 'Booking orchestrator', lines, tone, badge });
const svc = (id, y, title, lines, tone = 'none', badge) => ({ id, x: 470, y, w: 190, title, lines, tone, badge });
const FL = 20, HO = 125, PA = 230;

// a command going out and a reply coming back, both labelled
const call = (to, cmd, reply, tone = 'ok', replyTone = 'ok') => [
  { from: 'o', to, fs: 'r', ts: 'l', ff: 0.35, tf: 0.35, label: cmd, tone, ly: -10 },
  { from: to, to: 'o', fs: 'l', ts: 'r', ff: 0.7, tf: 0.7, label: reply, tone: replyTone, ly: 14 },
];

const happy = [
  {
    h: 310,
    line: 'start saga TRIP-7',
    result: { text: 'three services, three databases', tone: 'ok' },
    cards: [
      orch(['saga TRIP-7', 'state: STARTED'], 'new', 'saga'),
      svc('f', FL, 'Flight service', ['own database']),
      svc('h', HO, 'Hotel service', ['own database']),
      svc('p', PA, 'Payment service', ['own database']),
    ],
    note: 'Alice books a trip: a flight, a hotel and a payment. Each is owned by a different service with its own database. One database transaction cannot cover all three, so a saga runs them as three local transactions, led by an orchestrator.',
  },
  {
    h: 310,
    line: 'step 1: ReserveFlight',
    result: { text: 'seat 12A committed', tone: 'ok' },
    focus: ['o', 'f'],
    cards: [
      orch(['state: FLIGHT_RESERVED'], 'ok'),
      svc('f', FL, 'Flight service', ['seat 12A reserved', 'committed'], 'ok', 'step 1 done'),
      svc('h', HO, 'Hotel service', ['own database']),
      svc('p', PA, 'Payment service', ['own database']),
    ],
    arrows: call('f', 'ReserveFlight', 'FlightReserved'),
    note: 'Step 1: the orchestrator tells the flight service to reserve a seat. The flight service commits its own local transaction and replies.',
  },
  {
    h: 310,
    line: 'step 2: ReserveHotel',
    result: { text: 'room 305 committed', tone: 'ok' },
    focus: ['o', 'h'],
    cards: [
      orch(['state: HOTEL_RESERVED'], 'ok'),
      svc('f', FL, 'Flight service', ['seat 12A reserved'], 'ok'),
      svc('h', HO, 'Hotel service', ['room 305 reserved', 'committed'], 'ok', 'step 2 done'),
      svc('p', PA, 'Payment service', ['own database']),
    ],
    arrows: call('h', 'ReserveHotel', 'HotelReserved'),
    note: 'Step 2: the hotel service reserves a room, again in its own local transaction.',
  },
  {
    h: 310,
    line: 'step 3: ChargePayment',
    result: { text: 'saga COMPLETED', tone: 'ok' },
    focus: ['o', 'p'],
    cards: [
      orch(['state: COMPLETED'], 'ok', 'success'),
      svc('f', FL, 'Flight service', ['seat 12A reserved'], 'ok'),
      svc('h', HO, 'Hotel service', ['room 305 reserved'], 'ok'),
      svc('p', PA, 'Payment service', ['charged Alice', 'committed'], 'ok', 'step 3 done'),
    ],
    arrows: call('p', 'ChargePayment', 'PaymentCharged'),
    note: 'Step 3: the payment service charges Alice. This is the last step, so the saga is complete and the reservations are final. The data is consistent again, although it was briefly in between.',
  },
];

const compensate = [
  {
    h: 310,
    line: 'step 3: ChargePayment',
    result: { text: 'card declined: PaymentFailed', tone: 'bad' },
    focus: ['o', 'p'],
    cards: [
      orch(['state: HOTEL_RESERVED'], 'warn'),
      svc('f', FL, 'Flight service', ['seat 12A reserved'], 'ok'),
      svc('h', HO, 'Hotel service', ['room 305 reserved'], 'ok'),
      svc('p', PA, 'Payment service', ['card declined'], 'bad', 'failed'),
    ],
    arrows: call('p', 'ChargePayment', 'PaymentFailed', 'ok', 'bad'),
    note: 'The flight and the hotel are already reserved and committed. Now the payment step fails, because the card is declined.',
  },
  {
    h: 310,
    line: 'C2: CancelHotel',
    result: { text: 'the hotel step is undone first', tone: 'warn' },
    focus: ['o', 'h'],
    cards: [
      orch(['state: COMPENSATING'], 'warn', 'undo'),
      svc('f', FL, 'Flight service', ['seat 12A reserved'], 'ok'),
      svc('h', HO, 'Hotel service', ['room 305 cancelled', 'kept as CANCELLED'], 'new', 'compensated'),
      svc('p', PA, 'Payment service', ['card declined'], 'bad'),
    ],
    arrows: call('h', 'CancelHotel', 'HotelCancelled', 'bad', 'ok'),
    note: 'There is no rollback, because the earlier steps are already committed and visible. Instead the orchestrator runs compensating transactions in reverse order. First the hotel reservation is cancelled.',
  },
  {
    h: 310,
    line: 'C1: CancelFlight',
    result: { text: 'then the flight step', tone: 'warn' },
    focus: ['o', 'f'],
    cards: [
      orch(['state: COMPENSATING'], 'warn'),
      svc('f', FL, 'Flight service', ['seat 12A cancelled', 'kept as CANCELLED'], 'new', 'compensated'),
      svc('h', HO, 'Hotel service', ['room 305 cancelled'], 'new'),
      svc('p', PA, 'Payment service', ['card declined'], 'bad'),
    ],
    arrows: call('f', 'CancelFlight', 'FlightCancelled', 'bad', 'ok'),
    note: 'Then the flight reservation is cancelled. A compensation is a new business action, not a deleted row. It must also be safe to retry, so it is idempotent.',
  },
  {
    h: 310,
    line: 'saga TRIP-7 ends',
    result: { text: 'FAILED, nothing left half-done', tone: 'bad' },
    cards: [
      orch(['state: FAILED', 'all steps undone'], 'bad', 'rolled back'),
      svc('f', FL, 'Flight service', ['no active reservation'], 'ok'),
      svc('h', HO, 'Hotel service', ['no active reservation'], 'ok'),
      svc('p', PA, 'Payment service', ['nothing charged'], 'ok'),
    ],
    note: 'The saga ends in the FAILED state with nothing left half-done. Alice sees a clear "booking failed" result. Compensations must not fail for good, so they are retried until they succeed.',
  },
];

// choreography: a broker in the middle, services publish and subscribe
const bk = (lines, tone = 'ok', y = 125, h) => ({ id: 'mb', x: 245, y, w: 140, h, title: 'Message broker', lines, tone });
const bsvc = (id, x, y, title, lines, tone = 'none', badge) => ({ id, x, y, w: 170, title, lines, tone, badge });

const choreography = [
  {
    h: 330,
    line: 'publish BookingCreated',
    result: { text: 'no coordinator', tone: 'ok' },
    focus: ['b', 'mb'],
    cards: [bsvc('b', 20, 125, 'Booking service', ['TRIP-7: PENDING'], 'new'), bk(['BookingCreated'])],
    arrows: [{ from: 'b', to: 'mb', tone: 'new', label: 'publish', ly: -10 }],
    note: 'There is no coordinator. The booking service saves a pending booking and publishes BookingCreated to the message broker. It uses the outbox pattern, so the event is reliable.',
  },
  {
    h: 330,
    line: 'flight reacts, then hotel reacts',
    result: { text: 'each event triggers the next step', tone: 'ok' },
    focus: ['f', 'h', 'mb'],
    cards: [
      bsvc('f', 500, 20, 'Flight service', ['seat 12A reserved'], 'ok'),
      bsvc('h', 500, 230, 'Hotel service', ['room 305 reserved'], 'ok'),
      bk(['BookingCreated', 'FlightReserved', 'HotelReserved'], 'ok', 110, 130),
    ],
    arrows: [
      { from: 'mb', to: 'f', fs: 'r', ts: 'l', ff: 0.1, tf: 0.25, tone: 'ok', label: 'BookingCreated', lx: -6, ly: -14 },
      { from: 'f', to: 'mb', fs: 'l', ts: 'r', ff: 0.8, tf: 0.3, tone: 'ok', label: 'FlightReserved', lx: -6, ly: 16 },
      { from: 'mb', to: 'h', fs: 'r', ts: 'l', ff: 0.7, tf: 0.25, tone: 'ok', label: 'FlightReserved', lx: -6, ly: -14 },
      { from: 'h', to: 'mb', fs: 'l', ts: 'r', ff: 0.8, tf: 0.9, tone: 'ok', label: 'HotelReserved', lx: -6, ly: 16 },
    ],
    note: 'The flight service subscribes to BookingCreated, reserves a seat and publishes FlightReserved. The hotel service listens for that event, reserves a room, and publishes HotelReserved.',
  },
  {
    h: 330,
    line: 'payment fails: PaymentFailed',
    result: { text: 'hotel and flight undo their own steps', tone: 'warn' },
    cards: [
      bsvc('p', 20, 125, 'Payment service', ['charge failed'], 'bad', 'failed'),
      bk(['PaymentFailed'], 'bad', 110, 100),
      bsvc('f', 500, 20, 'Flight service', ['cancels seat 12A'], 'new', 'compensates'),
      bsvc('h', 500, 230, 'Hotel service', ['cancels room 305'], 'new', 'compensates'),
    ],
    arrows: [
      { from: 'p', to: 'mb', tone: 'bad', label: 'publish', ly: -10 },
      { from: 'mb', to: 'f', fs: 'r', ts: 'l', ff: 0.15, tone: 'ok', label: 'PaymentFailed', lx: -6, ly: -12 },
      { from: 'mb', to: 'h', fs: 'r', ts: 'l', ff: 0.85, tone: 'ok', label: 'PaymentFailed', lx: -6, ly: 16 },
    ],
    note: 'The payment service reacts to HotelReserved. If the charge fails it publishes PaymentFailed. The hotel and flight services both subscribe to it, and each undoes its own step.',
  },
  {
    h: 330,
    line: 'who sees the whole flow?',
    result: { text: 'nobody: it exists only in subscriptions', tone: 'warn' },
    cards: [
      bsvc('b', 20, 125, 'Booking service', ['hears BookingFailed', 'marks TRIP-7 FAILED'], 'ok'),
      { ...bk(['the flow lives only', 'in the subscriptions'], 'warn', 118), x: 320 },
    ],
    arrows: [{ from: 'mb', to: 'b', fs: 'l', ts: 'r', tone: 'ok', label: 'BookingFailed', ly: -10 }],
    note: 'Choreography needs no central controller and no extra service, which is simple for three or four steps. The cost is that the overall flow lives only in the subscriptions. It is hard to see, change and debug as it grows, and cyclic dependencies between services can appear.',
  },
];

export const SAGA_SCENES = [
  { id: 'happy', label: 'Orchestrated, success', title: 'Orchestrated saga: one coordinator runs the steps in order', stage: MsBoardStage, frames: happy },
  { id: 'compensate', label: 'Failure and compensation', title: 'When a step fails, earlier steps are undone with compensating transactions', stage: MsBoardStage, frames: compensate },
  { id: 'choreography', label: 'Choreography', title: "Choreographed saga: services react to each other's events", stage: MsBoardStage, frames: choreography },
];
