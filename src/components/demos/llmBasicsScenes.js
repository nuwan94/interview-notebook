// Frame data for the "How LLMs work, for engineers" walk-through, drawn by BoardStage.

import { BoardStage } from './BoardStage.jsx';

const box = (id, x, y, w, title, lines, tone = 'none', o = {}) => ({ id, x, y, w, title, lines, mono: true, tone, ...o });
const C1 = 14, C2 = 230, C3 = 446, W = 180;
const flow = (from, to, tone = 'ok') => ({ from, to, fs: 'r', ts: 'l', tone });

/** Three boxes in a row, with a wide summary underneath. */
const row = ({ line, result, boxes, summary, note, linked = true }) => ({
  h: 250,
  line,
  result,
  cards: [
    box('a', C1, 70, W, ...boxes[0]),
    box('b', C2, 70, W, ...boxes[1]),
    box('c', C3, 70, W, ...boxes[2]),
    box('x', C1, 180, 612, ...summary),
  ],
  arrows: linked ? [flow('a', 'b'), flow('b', 'c')] : [],
  note,
});

/* ---------- one token at a time ---------- */
const generateFrames = [
  row({
    line: 'you send text',
    result: { text: 'input', tone: 'ok' },
    boxes: [
      ['your request', ['"Why is my card', 'not working?"'], 'new'],
      ['the model', ['reads it all'], 'none'],
      ['next token', ['not chosen yet'], 'none'],
    ],
    summary: ['everything the model knows is here or in its training', ['nothing is looked up while it writes']],
    note: 'A call sends text in and gets text back.',
  }),
  row({
    line: 'it scores what could come next',
    result: { text: 'probabilities', tone: 'ok' },
    boxes: [
      ['text so far', ['"Your card', 'has been"'], 'none'],
      ['the model', ['scores every', 'token'], 'new'],
      ['likely next', ['blocked 0.67', 'frozen  0.24', 'sent    0.09'], 'ok'],
    ],
    summary: ['these numbers are an example', ['a real model has many thousands of tokens to choose from']],
    note: 'The output of one step is a list of chances, not a sentence.',
  }),
  row({
    line: 'one is picked and added',
    result: { text: '"blocked"', tone: 'ok' },
    boxes: [
      ['likely next', ['blocked 0.67', 'frozen  0.24'], 'none'],
      ['pick one', ['"blocked"'], 'new'],
      ['text so far', ['"Your card has', 'been blocked"'], 'ok'],
    ],
    summary: ['then the whole step runs again with the longer text', ['this is why an answer can be streamed']],
    note: 'An answer is built one token at a time.',
  }),
  row({
    line: 'it stops for a reason',
    result: { text: 'stop_reason', tone: 'warn' },
    boxes: [
      ['end_turn', ['finished', 'normally'], 'ok'],
      ['max_tokens', ['your limit,', 'answer cut off'], 'warn'],
      ['tool_use', ['run a tool,', 'send the result'], 'new'],
    ],
    summary: ['read the stop reason before you use the text', ['a cut off answer can still arrive as HTTP 200']],
    note: 'Also possible: refusal, and a full context window.',
    linked: false,
  }),
];

/* ---------- the context window ---------- */
const contextFrames = [
  row({
    line: 'turn 1',
    result: { text: 'small input', tone: 'ok' },
    boxes: [
      ['instructions', ['system prompt'], 'none'],
      ['question 1', ['from the user'], 'new'],
      ['answer 1', ['written into', 'the same window'], 'ok'],
    ],
    summary: ['the window holds the input and the answer together', ['tool definitions and documents count too']],
    note: 'The window is the most one request can hold.',
    linked: false,
  }),
  row({
    line: 'turn 2: everything is sent again',
    result: { text: 'input grew', tone: 'warn' },
    boxes: [
      ['instructions', ['sent again'], 'none'],
      ['turn 1', ['question and', 'answer, again'], 'warn'],
      ['question 2', ['the only new', 'part'], 'new'],
    ],
    summary: ['the model has no memory, your program resends the history', ['you pay for those tokens on every turn']],
    note: 'A chat that seems to remember is a program that repeats itself.',
    linked: false,
  }),
  row({
    line: 'turn 40: keep it small',
    result: { text: 'trimmed', tone: 'ok' },
    boxes: [
      ['instructions', ['cache this', 'stable start'], 'ok'],
      ['old turns', ['summarised'], 'new'],
      ['recent turns', ['kept in full'], 'ok'],
    ],
    summary: ['send what the task needs, not everything you have', ['quality tends to drop as the context grows']],
    note: 'Your code decides what goes into the window.',
    linked: false,
  }),
];

/* ---------- temperature ---------- */
const temperature = (t, a, b, c, result, note) => row({
  line: `temperature ${t}`,
  result: { text: result, tone: t === '1.0' ? 'ok' : 'warn' },
  boxes: [
    ['blocked', [a], 'ok'],
    ['frozen', [b], 'none'],
    ['sent', [c], 'none'],
  ],
  summary: ['same scores each time, only the temperature changed', ['the newest Claude models do not accept this setting']],
  note,
  linked: false,
});
const samplingFrames = [
  temperature('0.2', '0.99', '0.01', '0.00', 'steady', 'Low temperature: the top choice almost always wins.'),
  temperature('1.0', '0.67', '0.24', '0.09', 'balanced', 'The odds as the scores give them.'),
  temperature('2.0', '0.51', '0.31', '0.19', 'varied', 'High temperature: the odds flatten and rare choices show up.'),
];

/* ---------- cost ---------- */
const costFrames = [
  row({
    line: 'one call',
    result: { text: '$0.017', tone: 'ok' },
    boxes: [
      ['input', ['6,000 tokens', '$2 per million', '= $0.012'], 'none'],
      ['output', ['500 tokens', '$10 per million', '= $0.005'], 'warn'],
      ['total', ['$0.017'], 'ok'],
    ],
    summary: ['example prices, output usually costs several times more', ['hidden reasoning is billed as output']],
    note: 'Count both kinds of token.',
    linked: false,
  }),
  row({
    line: 'at scale',
    result: { text: '$1,700 a day', tone: 'warn' },
    boxes: [
      ['one call', ['$0.017'], 'none'],
      ['per day', ['100,000 calls'], 'new'],
      ['bill', ['$1,700 a day'], 'warn'],
    ],
    summary: ['estimate before you build, then compare with real usage', ['retries and agent loops multiply the number of calls']],
    note: 'A small cost per call becomes a large one at volume.',
  }),
  row({
    line: 'ways to lower it',
    result: { text: 'measure first', tone: 'ok' },
    boxes: [
      ['send less', ['trim history', 'and documents'], 'ok'],
      ['say less', ['ask for short', 'answers'], 'ok'],
      ['reuse', ['cache the', 'repeated start'], 'ok'],
    ],
    summary: ['a smaller model helps too, where it is good enough', ['check quality with a test set before switching']],
    note: 'The same steps usually lower latency as well.',
    linked: false,
  }),
];

export const LLM_BASICS_SCENES = [
  { id: 'generate', label: 'One token', title: 'How an answer is made', stage: BoardStage, frames: generateFrames },
  { id: 'context', label: 'Context', title: 'What fills the context window', stage: BoardStage, frames: contextFrames },
  { id: 'sampling', label: 'Temperature', title: 'The same scores, three temperatures', stage: BoardStage, frames: samplingFrames },
  { id: 'cost', label: 'Cost', title: 'Where the money goes', stage: BoardStage, frames: costFrames },
];
