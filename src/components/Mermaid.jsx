import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

// Mermaid is large, so it is loaded only when a lesson actually contains a diagram.
let mermaidPromise;
function loadMermaid() {
  mermaidPromise ??= import('mermaid').then(({ default: mermaid }) => mermaid);
  return mermaidPromise;
}

// the diagram colours come from the page theme, so mermaid is configured again before each drawing (light and dark differ)
function configure(mermaid) {
  {
    const css = getComputedStyle(document.documentElement);
    const v = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: 'base',
      look: 'handDrawn',
      handDrawnSeed: 7,
      fontFamily: "'Atkinson Hyperlegible', ui-sans-serif, system-ui, sans-serif",
      themeVariables: {
        fontSize: '14px',
        primaryColor: v('--color-pen-soft', '#d8eeee'),
        primaryBorderColor: v('--color-pen', '#0d5c63'),
        primaryTextColor: v('--color-ink', '#14171c'),
        lineColor: v('--color-soft', '#3a414c'),
        secondaryColor: v('--color-warn-soft', '#fdeccd'),
        tertiaryColor: v('--color-ok-soft', '#dff3e6'),
        noteBkgColor: v('--color-hi', '#ffe45c'),
        noteTextColor: v('--color-ink', '#14171c'),
        actorBkg: v('--color-pen-soft', '#d8eeee'),
        actorBorder: v('--color-pen', '#0d5c63'),
        actorTextColor: v('--color-ink', '#14171c'),
        signalColor: v('--color-ink', '#14171c'),
        signalTextColor: v('--color-ink', '#14171c'),
        sequenceNumberColor: '#ffffff',
      },
      flowchart: { curve: 'basis', htmlLabels: true, padding: 10, nodeSpacing: 36, rankSpacing: 30, wrappingWidth: 420, useMaxWidth: true },
      sequence: { mirrorActors: false, showSequenceNumbers: false, actorMargin: 50, messageMargin: 32, boxMargin: 12, wrap: true, wrapPadding: 8 },
    });
  }
  return mermaid;
}

// the lessons colour a few nodes with light fills (green, amber, red); in the dark theme those get dark fills and bright outlines
const DARK_COLOURS = { '#dff3e6': '#1f3a2a', '#2f7d4f': '#6ee7b7', '#fdeccd': '#3b2c14', '#a65b0a': '#fcd34d', '#fbe0de': '#3f201e', '#b4332f': '#ff8f86' };
const forTheme = (code, theme) => (theme === 'dark' ? Object.entries(DARK_COLOURS).reduce((c, [from, to]) => c.replaceAll(from, to), code) : code);

/** A ```mermaid fence, drawn as an SVG inside the same taped card as the animations. */
export function MermaidDiagram({ code }) {
  const ref = useRef(null);
  const id = 'mmd' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const [svg, setSvg] = useState('');
  const [error, setError] = useState('');
  const [theme, setTheme] = useState(() => document.documentElement.getAttribute('data-theme'));
  useEffect(() => {
    let wait;
    // redrawing is heavy, so it waits until the circle animation (about 0.6 s) has finished
    const mo = new MutationObserver(() => {
      clearTimeout(wait);
      wait = setTimeout(() => setTheme(document.documentElement.getAttribute('data-theme')), 650);
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => {
      clearTimeout(wait);
      mo.disconnect();
    };
  }, []);

  useEffect(() => {
    let live = true;
    loadMermaid()
      .then((m) => configure(m).render(id + theme, forTheme(code, theme)))
      .then(({ svg: out }) => live && setSvg(out))
      .catch((e) => live && setError(String(e?.message || e)));
    return () => {
      live = false;
    };
  }, [code, id, theme]);

  // keep the ruled lines of the page registered with the text after the figure
  useLayoutEffect(() => {
    const el = ref.current;
    const fit = () => {
      const lh = parseFloat(getComputedStyle(document.documentElement).fontSize) * 2;
      el.style.marginBottom = '0px';
      const h = el.getBoundingClientRect().height;
      el.style.marginBottom = `${lh + Math.ceil(h / lh) * lh - h}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <figure ref={ref} className="demo mermaid-fig" data-noread aria-label="Diagram">
      {error ? (
        <pre role="alert">{error}</pre>
      ) : svg ? (
        <div className="mermaid-svg" dangerouslySetInnerHTML={{ __html: svg }} />
      ) : (
        <p className="text-soft text-sm">Drawing diagram…</p>
      )}
    </figure>
  );
}
