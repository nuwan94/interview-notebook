// A toy language model: made-up scores for the word that follows each word. Odds are a real softmax of the scores.

export const START = ['Your', 'card'];
export const STOP = '[end]';
export const MAX_WORDS = 12;

const SCORES = {
  card: { has: 2.4, was: 1.7, is: 1.2 },
  has: { been: 2.8, expired: 1.6, a: 0.6 },
  was: { declined: 2.4, blocked: 1.8, stolen: 0.7 },
  is: { blocked: 1.9, ready: 1.4, 'on its way': 1 },
  been: { blocked: 3, frozen: 2, sent: 1 },
  a: { limit: 1.9, problem: 1.3, chip: 0.4 },
  blocked: { because: 1.8, by: 1.2, [STOP]: 0.9 },
  frozen: { because: 1.6, for: 1.2, [STOP]: 1 },
  declined: { because: 1.8, twice: 0.8, [STOP]: 1 },
  stolen: { [STOP]: 1.8, because: 0.6 },
  because: { of: 1.8, it: 1.5, you: 1 },
  of: { 'unusual activity': 2.2, 'a missed payment': 1.4, rain: -0.6 },
  it: { was: 1.6, is: 1.1, has: 0.9 },
  you: { 'asked us to': 1.6, 'moved house': 0.8 },
  by: { 'the bank': 1.9, mistake: 1.2, 'a penguin': -1 },
  for: { 'your safety': 2, '24 hours': 1.4 },
};
const ENDING = { [STOP]: 1 };

/** The possible next words with their odds, most likely first. */
export function oddsAfter(words) {
  const scores = SCORES[words[words.length - 1]] || ENDING;
  const weights = Object.entries(scores).map(([word, score]) => [word, Math.exp(score)]);
  const total = weights.reduce((sum, [, w]) => sum + w, 0);
  return weights.map(([word, w]) => ({ word, p: w / total })).sort((a, b) => b.p - a.p);
}

/** The word that a roll between 0 and 1 lands on. */
export function pickAt(odds, roll) {
  let left = roll;
  for (const o of odds) {
    left -= o.p;
    if (left < 0) return o.word;
  }
  return odds[odds.length - 1].word;
}
