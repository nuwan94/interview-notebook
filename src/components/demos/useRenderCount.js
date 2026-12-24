import { useEffect, useRef } from 'react';

/** Writes how often the component rendered into a node, without rendering again. */
export function useRenderCount() {
  const node = useRef(null);
  const n = useRef(0);
  useEffect(() => { n.current = 0; }, []);   // StrictMode mounts twice; count that once
  useEffect(() => {
    n.current += 1;
    if (!node.current) return;
    node.current.textContent = n.current;
    if (n.current > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      node.current.parentElement.animate([{ outline: '4px solid var(--color-warn)' }, { outline: '4px solid transparent' }], 700);
    }
  });
  return node;
}
