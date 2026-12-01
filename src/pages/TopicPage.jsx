import { useState } from 'react';
import { IcFlaskConical } from '../components/icons.jsx';
import { Link, useParams } from 'react-router-dom';
import { findTopic, topicLabs, topicLessonCount, topicLessons, topicPath, topicQuestionCount, topicTree } from '../lib/content.js';
import { topicAurora, topicBlurb, topicIcon } from '../lib/topics.js';
import { Holes } from '../components/Holes.jsx';
import { QuizButton } from '../components/Quiz.jsx';
import { labGroups } from '../components/Sidebar.jsx';
import { TopicCard } from '../components/TopicCard.jsx';
import { NotFound } from './LessonPage.jsx';

/** Breadcrumb trail Home › Java › Collections, built from the topic path. */
function Crumbs({ node }) {
  const trail = [];
  let cur = topicTree;
  for (const part of node.slug.split('/')) {
    cur = cur.children.find((c) => c.slug.split('/').pop() === part);
    trail.push(cur);
  }
  return (
    <nav aria-label="Breadcrumb" className="topic-crumbs" data-noread>
      <Link to="/">Home</Link>
      {trail.map((t, i) => (
        <span key={t.path}>
          {' › '}
          {i === trail.length - 1 ? <span aria-current="page">{t.name}</span> : <Link to={topicPath(t)}>{t.name}</Link>}
        </span>
      ))}
    </nav>
  );
}

/** Labs of a topic, one tab per lesson they belong to (plus "All"). A single group needs no tabs. */
function LabTabs({ node, labs }) {
  const groups = labGroups(labs);
  const [tab, setTab] = useState("all");
  const shown = tab === "all" ? groups : groups.filter((g) => (g.lesson ?? "other") === tab);
  return (
    <>
      {groups.length > 1 && (
        <div role="tablist" aria-label="Labs by lesson" className="lab-tabs">
          <button type="button" role="tab" aria-selected={tab === "all"} className="chip" onClick={() => setTab("all")}>
            All <span className="lab-tab-n">{labs.length}</span>
          </button>
          {groups.map((g) => {
            const id = g.lesson ?? "other";
            return (
              <button key={id} type="button" role="tab" aria-selected={tab === id} className="chip" onClick={() => setTab(id)}>
                {g.heading || "Other"} <span className="lab-tab-n">{g.labs.length}</span>
              </button>
            );
          })}
        </div>
      )}
          {shown.map((g) => (
            <div key={g.lesson ?? 'other'}>
              {g.heading && tab === "all" && <h3 className="lab-group-title">{g.heading}</h3>}
              <ul className="lesson-list">
                {g.labs.map((x) => (
                  <li key={x.slug} className="lesson-item">
                    <div className="flex-1 min-w-0">
                      <Link to={`/lab/${x.slug}`} className="font-hand font-bold text-xl no-underline">
                        {x.title}
                      </Link>
                      <br />
                      <span className="text-soft">{x.subtitle}</span>
                      <br />
                      <span className="text-sm font-bold text-pen">
                        {x.steps.length} steps{x.minutes ? ` · ${x.minutes} min` : ''}
                        {x.level ? ` · ${x.level}` : ''}
                        {x.topic.join(' / ') !== node.path ? ` · ${x.topic.at(-1)}` : ''}
                      </span>
                    </div>
                    <Link to={`/lab/${x.slug}`} className="btn primary !min-h-9 shrink-0 no-underline">
                      Open lab
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
    </>
  );
}

/** A topic or sub-topic page: its sub-topic cards, its lessons, and a quiz over everything inside it. */
export function TopicPage() {
  const { '*': splat } = useParams();
  const node = findTopic(splat);
  if (!node || !node.slug) return <NotFound />;
  const Icon = topicIcon(node);
  const all = topicLessons(node);
  const blurb = topicBlurb(node);
  const labs = topicLabs(node);
  return (
    <div className="paper prose-nb">
      <Holes />
      <header className="topic-hero" style={topicAurora(node)}>
        <Crumbs node={node} />
        <h1>
          <Icon aria-hidden="true" className="topic-hero-icon" /> {node.name}
        </h1>
        {blurb && <p className="topic-hero-blurb">{blurb}</p>}
        <ul className="topic-hero-stats" aria-label="What is inside">
          <li>
            <b>{topicLessonCount(node)}</b> {topicLessonCount(node) === 1 ? "lesson" : "lessons"}
          </li>
          <li>
            <b>{topicQuestionCount(node)}</b> questions
          </li>
          {labs.length > 0 && (
            <li>
              <b>{labs.length}</b> {labs.length === 1 ? "lab" : "labs"}
            </li>
          )}
        </ul>
        <QuizButton slugs={all.map((l) => l.slug)} title={`${node.name} quiz`} scoreKey={`topic:${node.slug}`} className="topic-hero-quiz" label={`Test my ${node.name} knowledge`} />
      </header>

      {node.children.length > 0 && (
        <>
          <h2>Sub-topics</h2>
          <div className="topic-grid">
            {node.children.map((c) => (
              <TopicCard key={c.path} node={c} />
            ))}
          </div>
        </>
      )}

      {labs.length > 0 && (
        <>
          <h2>
            <IcFlaskConical aria-hidden="true" className="inline-icon" /> {node.children.length > 0 ? `Labs in ${node.name}` : 'Labs'}
          </h2>
          <LabTabs key={node.path} node={node} labs={labs} />
        </>
      )}

      {node.lessons.length > 0 && (
        <>
          <h2>{node.children.length > 0 ? `Lessons in ${node.name}` : 'Lessons'}</h2>
          <ul className="lesson-list">
            {node.lessons.map((l) => (
              <li key={l.slug} className="lesson-item">
                <div className="flex-1 min-w-0">
                  <Link to={`/lessons/${l.slug}`} className="font-hand font-bold text-xl no-underline">
                    {l.title}
                  </Link>
                  <br />
                  <span className="text-soft">{l.summary}</span>
                  <br />
                  <span className="text-sm font-bold text-pen">
                    {l.questions.length} questions · {l.tags.join(', ')}
                  </span>
                </div>
                <QuizButton slug={l.slug} title={`${l.title} quiz`} className="btn primary !min-h-9 shrink-0" label="Quiz me" />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
