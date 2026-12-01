import { useEffect, useState } from 'react';

const WORDS_PER_MINUTE = 200;

/** The id of the section (or "top") that is currently at the reading line of the open lesson. */
export function useActiveSection(lesson) {
  const [active, setActive] = useState('top');
  useEffect(() => {
    setActive('top');
    if (!lesson) return;
    const els = [...document.querySelectorAll('[data-spy]')];
    if (!els.length || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(vis[0].target.id);
      },
      { rootMargin: '-90px 0px -65% 0px' },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [lesson]);
  return active;
}

/** Percent of the lesson article scrolled past (0 to 100), the minutes left to read, and whether the reader has scrolled far from the top. */
export function useReadingProgress(lesson) {
  const [state, setState] = useState({ pct: 0, left: 0, far: false });
  useEffect(() => {
    setState({ pct: 0, left: 0, far: false });
    if (!lesson) return;
    const article = document.querySelector('main article');
    if (!article) return;
    const minutes = Math.max(1, (article.innerText || '').split(/\s+/).length / WORDS_PER_MINUTE);
    let raf = 0;
    const measure = () => {
      raf = 0;
      const top = article.getBoundingClientRect().top + window.scrollY;
      const span = Math.max(article.offsetHeight - window.innerHeight, 1);
      const p = Math.min(1, Math.max(0, (window.scrollY - top) / span));
      const next = { pct: Math.round(p * 100), left: Math.ceil(minutes * (1 - p)), far: window.scrollY > 800 };
      setState((s) => (s.pct === next.pct && s.left === next.left && s.far === next.far ? s : next));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onScroll); // demos and images change the page height
    ro?.observe(article);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      ro?.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [lesson]);
  return state;
}
