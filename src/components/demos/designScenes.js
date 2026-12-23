// Frame data for the design-pattern walk-through. Every scene is drawn by UmlStage: class cards and
// arrows at fixed positions, planned so that no arrow crosses a card.
// card: { id, x, y, w, title, kind, lines, tone, badge }. arrow: { from, fs, ff, to, ts, tf, kind, tone, label }.
// tone: ok | bad | warn | new | none.

import { UmlStage } from './UmlStage.jsx';

const card = (id, x, y, w, title, lines = [], extra = {}) => ({ id, x, y, w, title, lines, ...extra });
const mark = (t, m) => ({ t, mark: m });

// ---------- design patterns ----------

// strategy: the cart holds one discount rule and calls it through the interface
const cartCard = (lines, tone = 'warn') => card('cart', 24, 40, 250, 'Cart', lines, { tone });
const strategyCard = card('ds', 380, 41.5, 230, 'DiscountStrategy', ['apply(total)'], { kind: 'interface', tone: 'ok' });
const pctCard = (tone, lines = ['total x 0.9']) => card('pct', 290, 200, 150, 'PercentOff(10)', lines, { tone });
const loyCard = (tone, lines = ['total - 15.00']) => card('loy', 460, 200, 160, 'LoyaltyTier(GOLD)', lines, { tone });
const strategyArrows = [
  { from: 'cart', fs: 'r', to: 'ds', ts: 'l', tone: 'ok', label: 'delegates to' },
  { from: 'pct', fs: 't', to: 'ds', ts: 'b', tf: 0.3, straight: true, kind: 'implements', tone: 'ok' },
  { from: 'loy', fs: 't', to: 'ds', ts: 'b', tf: 0.7, straight: true, kind: 'implements', tone: 'ok' },
];
const holdsPct = { id: 'holds-pct', from: 'cart', fs: 'b', ff: 0.3, to: 'pct', ts: 'l', tone: 'new', label: 'holds' };
// the arrow to the second rule passes under the first one, so it never crosses a card
const holdsLoy = { id: 'holds-loy', points: [[99, 108], [99, 276], [540, 276], [540, 251]], tone: 'new', label: 'holds', labelAt: [320, 269] };

// observer: OrderService keeps a list of listeners and calls each one
const LISTENERS = [
  ['email', 'EmailListener', 'sends a confirmation'],
  ['stock', 'InventoryListener', 'reserves the stock'],
  ['stats', 'AnalyticsListener', 'records the sale'],
  ['loyal', 'LoyaltyListener', 'awards points'],
];
const listenerCard = ([id, title, line], i, tone, marked, badge) =>
  card(id, 400, 24 + i * 68, 220, title, [marked ? mark(line, 'new') : line], { tone, badge });
const serviceCard = (lines, tone = 'warn', badge) => card('svc', 24, 90, 240, 'OrderService', lines, { tone, badge });
const listEntry = (i, m) => (m ? mark(`• ${LISTENERS[i][1]}`, m) : `• ${LISTENERS[i][1]}`);

// decorator: each wrapper sits around the next one, and a call passes through every wall
const caller = card('caller', 14, 145, 118, 'Caller', ['calls send()', 'on a Notifier']);
const emailCard = (tone = 'ok', badge) => card('email', 450, 80, 160, 'EmailNotifier', ['sends the email'], { tone, h: 150, badge });
const loggingCard = (tone = 'new', badge) =>
  card('log', 310, 55, 310, 'LoggingNotifier', ['logs how long', 'the call took'], { kind: 'wrap', tone, h: 200, sepW: 140, badge });
const retryCard = (tone = 'new', badge) =>
  card('retry', 160, 30, 470, 'RetryingNotifier', ['tries again if', 'the call fails'], { kind: 'wrap', tone, h: 250, sepW: 150, badge });
const call = (id, x1, x2, tone, label) => ({ id, points: [[x1, 170], [x2, 170]], tone, label });
const back = (id, x1, x2, tone, label) => ({ id, points: [[x1, 205], [x2, 205]], tone, label });

export const PATTERN_SCENES = [
  {
    id: 'strategy',
    label: 'Strategy',
    title: 'Strategy: swap the rule without touching the caller',
    stage: UmlStage,
    frames: [
      {
        h: 300,
        cards: [cartCard(['discount: DiscountStrategy', 'total() calls discount.apply()']), strategyCard, pctCard('none'), loyCard('none')],
        arrows: strategyArrows,
        note: 'Cart needs a discount rule. It does not hard-code one. It holds a DiscountStrategy, an interface with one method, and two rules implement it.',
      },
      {
        h: 300,
        line: 'Cart cart = new Cart(new PercentOff(10));',
        cards: [cartCard([mark('discount = PercentOff(10)', 'new'), 'total() calls discount.apply()']), strategyCard, pctCard('new'), loyCard('none')],
        arrows: [...strategyArrows, holdsPct],
        note: 'During a sale, the cart gets the PercentOff(10) rule.',
      },
      {
        h: 300,
        line: 'cart.total()',
        cards: [cartCard(['discount = PercentOff(10)', mark('total(): 100.00 -> 90.00', 'ok')]), strategyCard, pctCard('new', [mark('total x 0.9', 'ok')]), loyCard('none')],
        arrows: [...strategyArrows, holdsPct],
        result: { text: '90.00', tone: 'ok' },
        focus: ['cart', 'pct', 'holds-pct'],
        note: 'Cart calls apply() through the interface. It does not know which rule runs, and it has no if/else on the rule type.',
      },
      {
        h: 300,
        line: 'new Cart(new LoyaltyTier(GOLD)).total()',
        cards: [cartCard([mark('discount = LoyaltyTier(GOLD)', 'new'), mark('total(): 100.00 -> 85.00', 'ok')]), strategyCard, pctCard('none'), loyCard('new', [mark('total - 15.00', 'ok')])],
        arrows: [...strategyArrows, holdsLoy],
        result: { text: '85.00', tone: 'ok' },
        focus: ['cart', 'loy', 'holds-loy'],
        note: 'A gold customer gets the LoyaltyTier rule instead. The Cart class did not change. A new rule is just a new class, or a lambda.',
      },
    ],
  },
  {
    id: 'observer',
    label: 'Observer',
    title: 'Observer: one event, many independent listeners',
    stage: UmlStage,
    frames: [
      {
        h: 300,
        cards: [serviceCard(['listeners: (empty)']), ...LISTENERS.slice(0, 3).map((l, i) => listenerCard(l, i, 'none'))],
        arrows: [],
        note: 'OrderService does not know who cares about a new order. It only keeps a list of listeners, which is empty for now.',
      },
      {
        h: 300,
        cards: [
          serviceCard(['listeners:', listEntry(0, 'new'), listEntry(1, 'new'), listEntry(2, 'new')]),
          ...LISTENERS.slice(0, 3).map((l, i) => listenerCard(l, i, 'ok')),
        ],
        // each arrow points at the listener's entry in the list
        arrows: LISTENERS.slice(0, 3).map(([id], i) => ({ from: id, fs: 'l', to: 'svc', ts: 'r', tf: (54 + i * 17) / 102, straight: true, tone: 'ok', ...(i === 0 ? { label: 'subscribe', labelAt: [312, 72] } : {}) })),
        note: 'Three listeners subscribe. OrderService adds each one to its list. The list holds the OrderListener interface, not the concrete classes.',
      },
      {
        h: 300,
        line: 'orderService.place(order)',
        cards: [
          serviceCard(['listeners:', listEntry(0), listEntry(1), listEntry(2)], 'new'),
          ...LISTENERS.slice(0, 3).map((l, i) => listenerCard(l, i, 'new', true)),
        ],
        arrows: LISTENERS.slice(0, 3).map(([id], i) => ({ from: 'svc', fs: 'r', ff: 0.25 + i * 0.25, to: id, ts: 'l', straight: true, tone: 'new', ...(i === 1 ? { label: 'onPlaced(order)', labelAt: [318, 122] } : {}) })),
        result: { text: '3 listeners reacted', tone: 'ok' },
        note: 'An order is placed. OrderService loops over its list and calls onPlaced on each listener. Each one reacts in its own way.',
      },
      {
        h: 300,
        line: 'orderService.place(order)',
        cards: [
          serviceCard(['listeners:', listEntry(0), listEntry(1), listEntry(2), listEntry(3, 'new')], 'ok', 'not edited'),
          ...LISTENERS.slice(0, 3).map((l, i) => listenerCard(l, i, 'ok')),
          listenerCard(LISTENERS[3], 3, 'new', true, 'new class'),
        ],
        arrows: LISTENERS.map(([id], i) => ({ from: 'svc', fs: 'r', ff: 0.2 + i * 0.2, to: id, ts: 'l', straight: true, tone: i === 3 ? 'new' : 'ok' })),
        note: 'A fourth reaction is one new class and one subscribe call. OrderService is not edited. The price: the flow is harder to follow, and a slow listener must not hold up the others.',
      },
    ],
  },
  {
    id: 'decorator',
    label: 'Decorator',
    title: 'Decorator: add behaviour by wrapping',
    stage: UmlStage,
    frames: [
      {
        h: 300,
        cards: [caller, emailCard('ok', 'a Notifier')],
        arrows: [call('c-e', 132, 450, 'none', 'send()')],
        note: 'The caller only knows the Notifier interface. Right now the notifier is an EmailNotifier.',
      },
      {
        h: 300,
        line: 'new LoggingNotifier(new EmailNotifier())',
        cards: [caller, loggingCard('new', 'also a Notifier'), emailCard()],
        arrows: [call('c-l', 132, 310, 'none', 'send()'), call('l-e', 318, 450, 'none', 'next.send()')],
        note: 'Wrap it in a LoggingNotifier. It implements Notifier too and holds the next notifier. It does its extra work, then passes the call on. The caller cannot tell the difference.',
      },
      {
        h: 300,
        line: 'new RetryingNotifier(new LoggingNotifier(new EmailNotifier()))',
        cards: [caller, retryCard('new', 'also a Notifier'), loggingCard('ok'), emailCard()],
        arrows: [call('c-r', 132, 160, 'none'), call('r-l', 168, 310, 'none', 'next.send()'), call('l-e', 318, 450, 'none', 'next.send()')],
        note: 'Wrap again with a RetryingNotifier. The behaviours are combined while the program runs, with no subclass for each combination.',
      },
      {
        h: 300,
        line: 'notifier.send("Your order has shipped")',
        cards: [caller, retryCard('new'), loggingCard('new'), emailCard('new')],
        arrows: [call('c-r', 132, 160, 'new'), call('r-l', 168, 310, 'new', 'next.send()'), call('l-e', 318, 450, 'new', 'next.send()')],
        note: 'One call to send() goes in through every layer: first retry, then logging, then the email itself.',
      },
      {
        h: 300,
        line: 'notifier.send("Your order has shipped")',
        cards: [caller, retryCard('ok'), loggingCard('ok'), emailCard('ok')],
        arrows: [
          call('c-r', 132, 160, 'none'),
          call('r-l', 168, 310, 'none', 'next.send()'),
          call('l-e', 318, 450, 'none', 'next.send()'),
          back('e-l', 450, 318, 'ok', 'returns'),
          back('l-r', 310, 168, 'ok', 'returns'),
          back('r-c', 160, 132, 'ok'),
        ],
        result: { text: 'email sent, logged, retried if needed', tone: 'ok' },
        note: 'The result comes back out the same way. java.io works like this too: new BufferedReader(new InputStreamReader(in)).',
      },
    ],
  },
];
