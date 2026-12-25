'use client';

import { useEffect, useRef } from 'react';

// One tooltip for everything that carries data-tip: hover, keyboard focus, or a tap on a tablet.
export function Tips() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const show = (target: EventTarget | null) => {
      const el = target instanceof Element ? target.closest<HTMLElement | SVGElement>('[data-tip]') : null;
      if (!el) { box.style.opacity = '0'; return; }
      box.textContent = el.getAttribute('data-tip');
      const r = el.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
      box.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
      box.style.top = `${r.top - h - 8 > 60 ? r.top - h - 8 : Math.min(window.innerHeight - h - 8, r.bottom + 8)}px`;
      box.style.opacity = '1';
    };
    const over = (e: Event) => show(e.target), hide = () => show(null);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') hide(); };
    document.addEventListener('pointerover', over); document.addEventListener('focusin', over); document.addEventListener('click', over);
    document.addEventListener('keydown', key); document.addEventListener('scroll', hide, true);
    return () => {
      document.removeEventListener('pointerover', over); document.removeEventListener('focusin', over); document.removeEventListener('click', over);
      document.removeEventListener('keydown', key); document.removeEventListener('scroll', hide, true);
    };
  }, []);
  return <div ref={ref} className="tip" role="tooltip" />;
}
