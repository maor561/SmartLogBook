'use client';

import { useSyncExternalStore } from 'react';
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
    </div>
  );
}

export function HistToggle({ checked, on, off }: { checked: boolean; on: string; off: string }) {
  const router = useRouter();
  return <button type="button" className="ico-btn" aria-pressed={checked} aria-label="כולל טיסות היסטוריות" data-tip="כולל טיסות היסטוריות" onClick={() => router.push(checked ? off : on)}><Icon name="history" /></button>;
}
