import { IcPause, IcPlay, IcRotateCcw } from './icons.jsx';

/** Label of the play button of an animation player: pause while playing, replay at the end, otherwise play. */
export function PlayLabel({ p }) {
  const Icon = p.playing ? IcPause : p.index >= p.last ? IcRotateCcw : IcPlay;
  return (
    <>
      <Icon aria-hidden="true" className="btn-icon" /> {p.playing ? 'Pause' : p.index >= p.last ? 'Play again' : 'Play'}
    </>
  );
}
