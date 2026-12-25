'use client';

import { useState, useTransition } from 'react';
import type { DraftCosts } from '@/lib/flight-view';
import { Panel } from '@/components/Visual';
import { saveDraftCosts } from '../flight-actions';
import { GsxFields } from './Gsx';

const str = (v: number | null | undefined) => (v == null ? '' : String(v));
const num = (s: string) => (s.trim() === '' || Number.isNaN(Number(s.replace(/,/g, ''))) ? null : Number(s.replace(/,/g, '')));
const KEYS = ['fuelKg', 'fuel', 'ground', 'catering'] as const;

// GSX costs during the flight (fuel and catering are known at the gate). The
// completion form at GATE starts from what is saved here.
export function DraftCostsPanel({ ofpId, initial }: { ofpId: string; initial: DraftCosts | null }) {
  const [v, setV] = useState({ fuel: str(initial?.fuel), ground: str(initial?.ground), catering: str(initial?.catering), fuelKg: str(initial?.fuelKg) });
  const [saved, setSaved] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const dirty = KEYS.some((k) => num(v[k]) !== (saved?.[k] ?? null));

  function save() {
    const c = { fuel: num(v.fuel), ground: num(v.ground), catering: num(v.catering), fuelKg: num(v.fuelKg) };
    start(async () => {
      const r = await saveDraftCosts(ofpId, c);
      if (r.ok) { setSaved(c); setMsg({ ok: true, text: 'נשמר' }); }
      else setMsg({ ok: false, text: r.errors.join(' · ') });
    });
  }

  return (
    <Panel icon="coin" name="GSX" end={msg ? <span className={msg.ok ? 'ok' : 'err'} role="status">{msg.text}</span> : dirty ? <span className="wrn">לא נשמר</span> : null}>
      <GsxFields value={v} onChange={(x) => { setV(x); setMsg(null); }} />
      <button type="button" className="btn btn-sm btn-primary vx-save" disabled={pending || !dirty} data-tip="יחכה לך בטופס ההשלמה, ואפשר לתקן שם" onClick={save}>{pending ? 'שומר…' : 'שמור'}</button>
    </Panel>
  );
}
