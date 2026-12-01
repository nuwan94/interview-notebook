import { useEffect, useState } from 'react';
import { LuFlaskConical } from 'react-icons/lu';
import { NavLink } from 'react-router-dom';
import { getLesson, topicAncestors, topicContains, topicLabs, topicLessonCount, topicLessons, topicTree } from '../lib/content.js';

// paths of every topic (at any depth) that contains the lesson
const ancestorsOf = (node, slug, out = []) => {
  for (const c of node.children) {
    if (topicContains(c, slug)) {
      out.push(c.path);
      ancestorsOf(c, slug, out);
    }
  }
  return out;
};

/** Labs grouped by their lesson (in lab order). A lone group needs no heading. */
export function labGroups(list) {
  const groups = [];
  for (const x of list) {
    let g = groups.find((y) => y.lesson === (x.lesson ?? null));
    if (!g) groups.push((g = { lesson: x.lesson ?? null, heading: x.lesson ? getLesson(x.lesson)?.nav : '', labs: [] }));
    g.labs.push(x);
  }
  if (groups.length === 1) groups[0].heading = '';
  return groups;
}

/**
 * One level of the topic tree. In "lessons" mode it lists the lessons of the topic and its sub-topics; in "labs" mode the same tree lists only labs,
 * grouped by lesson. Keeping them apart keeps the lesson order clean, and the labs tree is collapsed until asked for.
 */
function TopicBranch({ node, mode, lesson, lab, onNavigate, link, expanded, toggle }) {
  const labsMode = mode === 'labs';
  const children = node.children.filter((c) => (labsMode ? topicLabs(c).length : topicLessonCount(c)) > 0);
  return (
    <>
      {!labsMode &&
        node.lessons.map((l) => (
          <li key={l.slug}>
            <NavLink
              to={`/lessons/${l.slug}`}
              onClick={onNavigate}
              end
              className={({ isActive }) => `${link} font-bold ${isActive || lesson?.slug === l.slug ? 'bg-white text-pen shadow-sm' : ''}`}
            >
              {l.nav}
            </NavLink>
          </li>
        ))}
      {labsMode && node.labs?.length > 0 && (
        <li className="nav-labs">
          {labGroups(node.labs).map((g) => (
            <div key={g.lesson ?? 'other'}>
              {g.heading && <span className="nav-labs-lesson">{g.heading}</span>}
              <ul className="list-none m-0 p-0">
                {g.labs.map((x) => (
                  <li key={x.slug}>
                    <NavLink
                      to={`/lab/${x.slug}`}
                      onClick={onNavigate}
                      className={({ isActive }) => `${link} ${isActive || lab?.slug === x.slug ? 'bg-white text-pen font-bold shadow-sm' : ''}`}
                    >
                      {x.nav ?? x.title}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </li>
      )}
      {children.map((c) => {
        const open = expanded.has(c.path);
        return (
          <li key={c.path}>
            <button
              type="button"
              onClick={() => toggle(c.path)}
              aria-expanded={open}
              className="flex w-full items-center gap-1 rounded px-1 py-1 text-left font-hand font-bold text-[1.05rem] text-pen hover:bg-white/70 cursor-pointer"
            >
              <span aria-hidden="true" className="inline-block w-4 text-xs transition-transform" style={{ transform: open ? 'rotate(90deg)' : 'none' }}>
                ▶
              </span>
              <span className="flex-1">{c.name}</span>
              <span className="text-xs font-sans font-normal text-soft">{labsMode ? topicLabs(c).length : topicLessonCount(c)}</span>
            </button>
            {open && (
              <ul className="list-none m-0 ml-2 pl-2 border-l-2 border-slate-300">
                <TopicBranch node={c} mode={mode} lesson={lesson} lab={lab} onNavigate={onNavigate} link={link} expanded={expanded} toggle={toggle} />
              </ul>
            )}
          </li>
        );
      })}
    </>
  );
}

// accordion toggle for a set of open topic paths: opening a topic closes its siblings (and everything inside them), except the ones in `keep`
const parentOf = (p) => p.slice(0, Math.max(p.lastIndexOf('/'), 0));
const inside = (p, root) => p === root || p.startsWith(root + '/');
const toggled = (s, path, keep) => {
  if (s.has(path)) return new Set([...s].filter((p) => !inside(p, path)));
  const siblings = [...s].filter((p) => p !== path && parentOf(p) === parentOf(path) && !keep.includes(p));
  return new Set([...s].filter((p) => !siblings.some((x) => inside(p, x))).concat(path));
};
const samePath = (s, path) => s.size === path.length && path.every((p) => s.has(p));

/** Index tabs: the lessons grouped by topic, or the labs, with a filter box. "On this page" lives in LessonNav (right column or reading strip). */
export function Sidebar({ lesson, lab, onNavigate }) {
  const [tab, setTab] = useState(lab ? 'labs' : 'lessons');
  const [q, setQ] = useState('');
  const [expanded, setExpanded] = useState(() => new Set()); // lesson topics the reader opened; everything starts collapsed
  const [labExpanded, setLabExpanded] = useState(() => new Set());
  const toggle = (path) => setExpanded((s) => toggled(s, path, lesson ? ancestorsOf(topicTree, lesson.slug) : []));
  const toggleLab = (path) => setLabExpanded((s) => toggled(s, path, lab ? topicAncestors(lab.topic) : []));
  const showCurrent = () => setTimeout(() => document.querySelector('nav[aria-label="Notebook navigation"] a[aria-current="page"]')?.scrollIntoView({ block: 'nearest' }), 50);

  // opening a lesson (link, search, deep link) shows only the path to it and closes the rest
  useEffect(() => {
    if (!lesson) return;
    setTab('lessons');
    const path = ancestorsOf(topicTree, lesson.slug);
    setExpanded((s) => (samePath(s, path) ? s : new Set(path)));
    const t = showCurrent();
    return () => clearTimeout(t);
  }, [lesson]);

  // a lab page opens the Labs tab on the sub-topic that holds the lab
  useEffect(() => {
    if (!lab) return;
    setTab('labs');
    const path = topicAncestors(lab.topic);
    setLabExpanded((s) => (samePath(s, path) ? s : new Set(path)));
    const t = showCurrent();
    return () => clearTimeout(t);
  }, [lab]);

  const link = 'block rounded px-2 py-1 text-[0.95rem] hover:bg-white/70';
  const on = 'bg-white text-pen font-bold shadow-sm';
  const term = q.trim().toLowerCase();
  const labsCount = topicLabs(topicTree).length;
  const lessonsCount = topicLessonCount(topicTree);
  const hits = term
    ? tab === 'labs'
      ? topicLabs(topicTree).filter((x) => `${x.nav ?? ''} ${x.title ?? ''}`.toLowerCase().includes(term))
      : topicLessons(topicTree).filter((l) => `${l.nav} ${l.title} ${l.tags.join(' ')}`.toLowerCase().includes(term))
    : null;
  const tabCls = (t) => `flex-1 rounded-md px-2 py-1 font-hand font-bold text-[1.05rem] cursor-pointer ${tab === t ? 'bg-white text-pen shadow-sm' : 'text-soft hover:bg-white/70'}`;

  return (
    <nav aria-label="Notebook navigation" className="text-sm">
      <div role="tablist" aria-label="Lessons or labs" className="flex gap-1 mb-2 rounded-lg bg-slate-200/70 p-1">
        <button type="button" role="tab" aria-selected={tab === 'lessons'} className={tabCls('lessons')} onClick={() => setTab('lessons')}>
          Lessons <span className="text-xs font-sans font-normal">{lessonsCount}</span>
        </button>
        <button type="button" role="tab" aria-selected={tab === 'labs'} className={tabCls('labs')} onClick={() => setTab('labs')}>
          <LuFlaskConical aria-hidden="true" className="inline -mt-0.5 mr-0.5" />
          Labs <span className="text-xs font-sans font-normal">{labsCount}</span>
        </button>
      </div>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={tab === 'labs' ? 'Filter labs…' : 'Filter lessons…'}
        aria-label={tab === 'labs' ? 'Filter labs' : 'Filter lessons'}
        className="w-full mb-2 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-[0.95rem]"
      />
      <ul className="list-none m-0 p-0 mb-2">
        <li className="lg:hidden">
          <NavLink to="/" end onClick={onNavigate} className={({ isActive }) => `${link} ${isActive ? on : ''}`}>
            Home
          </NavLink>
        </li>
        {hits ? (
          hits.length ? (
            hits.slice(0, 40).map((x) => (
              <li key={x.slug}>
                <NavLink to={tab === 'labs' ? `/lab/${x.slug}` : `/lessons/${x.slug}`} onClick={onNavigate} className={({ isActive }) => `${link} ${isActive ? on : ''}`}>
                  {x.nav ?? x.title}
                </NavLink>
              </li>
            ))
          ) : (
            <li className="px-2 py-1 text-soft">Nothing matches “{q.trim()}”.</li>
          )
        ) : tab === 'lessons' ? (
          <>
            <TopicBranch node={topicTree} mode="lessons" lesson={lesson} lab={lab} onNavigate={onNavigate} link={link} expanded={expanded} toggle={toggle} />
            <li>
              <NavLink to="/glossary" onClick={onNavigate} className={({ isActive }) => `${link} ${isActive ? on : ''}`}>
                Glossary
              </NavLink>
            </li>
          </>
        ) : (
          <TopicBranch node={topicTree} mode="labs" lesson={lesson} lab={lab} onNavigate={onNavigate} link={link} expanded={labExpanded} toggle={toggleLab} />
        )}
      </ul>
    </nav>
  );
}
