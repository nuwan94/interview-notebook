// Runs a stack of Notifier decorators around an email server that fails its first two sends.

export const FAILS_FIRST = 2;
export const LIMIT = 2; // sends the limit layer lets through
const TRIES = 3;

/** layers are listed from the outside in: 'retry', 'log', 'limit'. */
export function send(layers) {
  const events = [];
  let served = 0;
  let used = 0;
  const email = () => {
    served++;
    const ok = served > FAILS_FIRST;
    events.push({ at: 'email', ok });
    if (!ok) throw new Error('server error');
  };
  const wrap = {
    retry: (next) => () => {
      for (let i = 1; ; i++) {
        try {
          return next();
        } catch (e) {
          if (i === TRIES) throw e;
          events.push({ at: 'retry' });
        }
      }
    },
    log: (next) => () => {
      events.push({ at: 'log' });
      return next();
    },
    limit: (next) => () => {
      if (used >= LIMIT) {
        events.push({ at: 'limit' });
        throw new Error('limit reached');
      }
      used++;
      return next();
    },
  };
  const run = layers.reduceRight((next, name) => wrap[name](next), email);
  let delivered = true;
  try {
    run();
  } catch {
    delivered = false;
  }
  return { delivered, events, logs: events.filter((e) => e.at === 'log').length, sends: served };
}
