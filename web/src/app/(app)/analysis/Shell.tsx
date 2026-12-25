'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/Icon';

// The two display choices of the screen (ADR-065), remembered per browser: one-word names beside the
// icons, and the exact tables. Storage may be missing (private window): then the choice lives until reload.
type Pref = 'names' | 'tables';
const DEFAULT: Record<Pref, boolean> = { names: true, tables: false };
const memory: Partial<Record<Pref, boolean>> = {};
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
function read(p: Pref): boolean {
  if (memory[p] === undefined) {
    try { const v = localStorage.getItem(`analysis.${p}`); memory[p] = v === null ? DEFAULT[p] : v === '1'; } catch { memory[p] = DEFAULT[p]; }
  }
  return memory[p]!;
}
function write(p: Pref, on: boolean) {
  memory[p] = on;
  try { localStorage.setItem(`analysis.${p}`, on ? '1' : '0'); } catch { /* kept in memory */ }
  listeners.forEach((fn) => fn());
}
const usePref = (p: Pref) => useSyncExternalStore(subscribe, () => read(p), () => DEFAULT[p]);

export function Shell({ toolbar, tables, children }: { toolbar: React.ReactNode; tables: React.ReactNode; children: React.ReactNode }) {
  const names = usePref('names'), open = usePref('tables');
  return (
    <div className={`an-shell${names ? '' : ' no-names'}`}>
      <div className="toolbar an-toolbar">
        {toolbar}
        <div className="tb-end">
          <button type="button" className="ico-btn" aria-pressed={names} aria-label="שמות ליד הסמלים" data-tip="שמות ליד הסמלים" onClick={() => write('names', !names)}><Icon name="tag" /></button>
          <button type="button" className="ico-btn" aria-pressed={open} aria-label="טבלאות" data-tip="טבלאות" onClick={() => write('tables', !open)}><Icon name="table" /></button>
          <button type="button" className="ico-btn" aria-label="הדפס כדוח" data-tip="הדפס כדוח" onClick={() => window.print()}><Icon name="print" /></button>
        </div>
      </div>
      {children}
      <div className={`an-tables${open ? '' : ' closed'}`}>{tables}</div>
      <Tips />
    </div>
  );
}

export function HistToggle({ checked, on, off }: { checked: boolean; on: string; off: string }) {
  const router = useRouter();
  return <button type="button" className="ico-btn" aria-pressed={checked} aria-label="כולל טיסות היסטוריות" data-tip="כולל טיסות היסטוריות" onClick={() => router.push(checked ? off : on)}><Icon name="history" /></button>;
}

// One tooltip for everything that carries data-tip: hover, keyboard focus, or a tap on a tablet.
function Tips() {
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
  return <div ref={ref} className="an-tip" role="tooltip" />;
}
