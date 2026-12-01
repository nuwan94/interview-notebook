import { useEffect, useState } from 'react';
import { LuArrowUp, LuChevronDown, LuListTree } from 'react-icons/lu';
import { Link } from 'react-router-dom';
import { LEVELS } from '../lib/content.js';
import { useActiveSection, useReadingProgress } from '../lib/lessonScroll.js';

/** A thin bar along the bottom edge of the sticky header showing how far through the lesson the reader is. */
export function ProgressBar({ lesson }) {
  const { pct } = useReadingProgress(lesson);
  if (!lesson) return null;
  return (
    <div className="absolute inset-x-0 bottom-0 h-[3px]" role="progressbar" aria-label="Reading progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
      <div className="h-full bg-pen" style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Jump to the top of the page once the reader has scrolled a long way down. */
export function BackToTop({ lesson }) {
  const { far } = useReadingProgress(lesson);
  if (!lesson || !far) return null;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  return (
    <button
      type="button"
      className="btn fixed bottom-4 right-4 z-30 !rounded-full !px-3 shadow-lg"
      onClick={() => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })}
      aria-label="Back to the top of the page"
      data-tip="Back to top"
    >
      <LuArrowUp aria-hidden="true" />
    </button>
  );
}

/** The sections of a lesson (and its questions, by level) as links, with the section being read marked. */
export function LessonToc({ lesson, active, onNavigate }) {
  const link = 'block rounded px-2 py-1 text-[0.95rem] hover:bg-white/70';
  const sub = 'block px-2 py-0.5 text-[0.85rem] leading-snug hover:bg-white/70 rounded';
  return (
    <ul className="list-none m-0 p-0 border-l-2 border-slate-300">
      {lesson.sections.map((s) => (
        <li key={s.id}>
          <Link
            to={`/lessons/${lesson.slug}/${s.id}`}
            onClick={onNavigate}
            aria-current={active === s.id ? 'location' : undefined}
            className={`${link} -ml-0.5 border-l-2 ${active === s.id ? 'border-pen font-bold text-pen bg-white/70' : 'border-transparent'}`}
          >
            {s.title}
          </Link>
          {lesson.subnav && s.subs?.length > 0 && !s.isQuestions && (
            <ul className="list-none m-0 pl-3 mb-1">
              {s.subs.map((x) => (
                <li key={x.id}>
                  <Link to={`/lessons/${lesson.slug}/${x.id}`} onClick={onNavigate} className={sub}>
                    {x.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {s.isQuestions && (
            <ul className="list-none m-0 pl-3">
              {LEVELS.map((lv) => {
                const qs = lesson.questions.filter((q) => q.level === lv);
                if (!qs.length) return null;
                return (
                  <li key={lv}>
                    <details>
                      <summary className={`cursor-pointer py-0.5 px-2 level-${lv}`}>
                        <span className="badge">{lv}</span> <span className="text-soft">{qs.length}</span>
                      </summary>
                      <ul className="list-none m-0 pl-1">
                        {qs.map((q) => (
                          <li key={q.id}>
                            <Link to={`/lessons/${lesson.slug}/${q.id}`} onClick={onNavigate} className={sub}>
                              {q.title}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </details>
                  </li>
                );
              })}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Wide screens: a sticky right-hand column with the lesson's contents. */
export function TocRail({ lesson }) {
  const active = useActiveSection(lesson);
  const { pct, left } = useReadingProgress(lesson);
  return (
    <nav aria-label="On this page" className="text-sm">
      <p className="font-hand font-bold text-lg text-pen m-0">On this page</p>
      <p className="m-0 mb-2 text-xs text-soft tabular-nums">
        {pct}% read · about {left} min left
      </p>
      <LessonToc lesson={lesson} active={active} />
    </nav>
  );
}

/** Narrow screens: a sticky strip under the header showing the section being read; tap it for the full contents. */
export function ReadingStrip({ lesson }) {
  const [open, setOpen] = useState(false);
  const active = useActiveSection(lesson);
  const { pct, left } = useReadingProgress(lesson);
  useEffect(() => setOpen(false), [lesson]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  const i = lesson.sections.findIndex((s) => s.id === active);
  const where = i < 0 ? 'Start' : lesson.sections[i].title;
  return (
    <div className="xl:hidden sticky top-[3.6rem] z-20 bg-desk/95 backdrop-blur border-b border-slate-300">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="toc-sheet"
        className="mx-auto flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm cursor-pointer"
      >
        <LuListTree aria-hidden="true" className="shrink-0 text-pen" />
        <span className="flex-1 min-w-0 truncate font-bold text-pen">
          <span className="font-normal text-soft tabular-nums">{i < 0 ? 'Start' : `${i + 1}/${lesson.sections.length}`} · </span>
          {i < 0 ? lesson.title : where}
        </span>
        <span className="shrink-0 text-xs text-soft tabular-nums">
          {pct}% · {left} min
        </span>
        <LuChevronDown aria-hidden="true" className="shrink-0 transition-transform" style={{ transform: open ? 'rotate(180deg)' : 'none' }} />
      </button>
      {open && (
        <>
          <button type="button" aria-label="Close contents" className="fixed inset-0 z-[-1] cursor-default" onClick={() => setOpen(false)} />
          <div id="toc-sheet" className="absolute inset-x-0 top-full max-h-[70vh] overflow-y-auto border-b border-slate-300 bg-sidebar p-3 shadow-lg">
            <LessonToc lesson={lesson} active={active} onNavigate={() => setOpen(false)} />
          </div>
        </>
      )}
    </div>
  );
}
