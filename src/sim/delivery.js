// Models behind the CI/CD demos.

/** Lines that two sides changed by chance in the same place. You 40 lines a day, the team 200, in 8,000 lines. */
export const collisions = (days) => Math.round((40 * days * 200 * days) / 8000);

/** GitLab jobs with minutes. Returns [name, from, to] and the total. */
export function pipeline({ needs, split }) {
  const slow = split ? 3 : 9;
  const build = [0, 2], unit = [2, 5], tests = [2, 2 + slow];
  const testsEnd = Math.max(unit[1], tests[1]);
  const image = needs ? [2, 4] : [testsEnd, testsEnd + 2];
  const start = Math.max(testsEnd, image[1]);
  return { jobs: [['build', ...build], ['unit tests', ...unit], ['slow tests', ...tests], ['image', ...image], ['deploy to test', start, start + 1]], total: start + 1 };
}

/** Builds that all arrive at 9:00, 6 minutes each. */
export function queue(builds, executors, perBuild) {
  return Array.from({ length: builds }, (_, i) => {
    const from = perBuild ? 0.5 : Math.floor(i / executors) * 6;
    return [from, from + 6];
  });
}

/** Share of users on the new version, `t` minutes after the start. null: the site is down. */
export const SHARE = {
  recreate: (t) => (t < 2 ? null : 1),
  rolling: (t) => Math.min(1, Math.floor(t / 2 + 1) / 5),
  bluegreen: () => 1,
  canary: (t) => (t < 10 ? 0.01 : t < 20 ? 0.05 : t < 30 ? 0.25 : 1),
};
export const BACK = { recreate: 4, rolling: 6, bluegreen: 0, canary: 0 };
/** 1,000 users a minute, all errors come from the new version. Counts people with an error or a closed site. */
export function hurt(kind, notice) {
  let users = 0;
  const step = 0.1;
  for (let i = 0; i < Math.round((notice + BACK[kind]) / step); i++) {
    const t = i * step;
    let share = SHARE[kind](Math.min(t, notice)) ?? 1;
    if (t >= notice && kind === 'rolling') share *= 1 - (t - notice) / BACK.rolling;
    users += share * 1000 * step;
  }
  return Math.round(users);
}

/* ---------- renaming a column while both versions run ---------- */
export const DB0 = { add: false, stage: 0, copied: null, dropped: false, broke: 0 };
export function check(s) {
  const out = [];
  if (s.stage < 2 && s.dropped) out.push('Version 1 reads name, and the column is gone.');
  if (s.stage > 0 && !s.add) out.push('Version 2 writes full_name, and there is no such column.');
  if (s.dropped && s.stage === 2 && s.copied === null) out.push('The old names were never copied. They are lost.');
  if (s.dropped && s.stage === 2 && s.copied === 'early') out.push('Version 1 wrote more names after your copy. Those are lost.');
  return out;
}
export function doStep(s, step) {
  const n = { add: { ...s, add: true }, roll: { ...s, stage: s.stage + 1 }, copy: { ...s, copied: s.stage === 2 ? 'full' : 'early' }, drop: { ...s, dropped: true } }[step];
  return { ...n, broke: s.broke + (check(n).length > 0 ? 1 : 0) };
}
