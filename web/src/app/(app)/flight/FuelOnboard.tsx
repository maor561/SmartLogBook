'use client';

import type { FuelResult, FuelStart } from '@/lib/fuel-onboard';
import { Icon } from '@/components/Icon';
import { Tank } from '@/components/Visual';

// Fuel on board (sketch s15, s17; ADR-062): what is left at GATE, the tanks before refuelling when the
// previous flight of this registration did not record them, and how the fuel line is reached.
// Used by the completion form and by the logbook's edit form.

export type FuelKgText = { bought: string; remain: string; start: string };

const kg = (v: number) => Math.round(v).toLocaleString('en-US');
const usd = (v: number) => `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const num = (s: string) => (s.trim() === '' || Number.isNaN(Number(s.replace(/,/g, ''))) ? null : Number(s.replace(/,/g, '')));

export function FuelOnboard({ start, reg, value, onChange, result, startEditable = !start, planKg = null }: {
  start: FuelStart | null; reg: string | null; value: FuelKgText; onChange: (v: FuelKgText) => void; result: FuelResult; startEditable?: boolean; planKg?: number | null;
}) {
  const s = result.ok ? result.state : null;
  const had = startEditable ? num(value.start) : start?.kg ?? null, bought = num(value.bought), top = (had ?? 0) + (bought ?? 0);
  return (
    <div className="vx-fuel">
      <Tank left={s ? s.remain_kg : top} burned={s?.burned_kg ?? 0} top={top} />
      <div className="irows">
        <div className="irow f" tabIndex={startEditable ? undefined : 0} data-tip={startEditable ? (reg ? 'דלק במכלים לפני התדלוק\nהטיסה הקודמת של המטוס לא רשמה כמה נשאר' : 'דלק במכלים לפני התדלוק\nאין רישום ב-OFP, ולכן אין רצף בין טיסות') : `נשאר מ-${start?.from?.label ?? 'הטיסה הקודמת'}${start ? ` · ${usd(start.usd)}` : ''}`}>
          <Icon name="history" /><span className="nm">היה</span>
          {startEditable
            ? <span className="vx-in"><input inputMode="decimal" placeholder="0" aria-label="דלק במכלים לפני התדלוק, בק״ג" value={value.start} onChange={(e) => onChange({ ...value, start: e.target.value })} /><em>kg</em></span>
            : <span className="n">{had == null ? '—' : kg(had)}</span>}
        </div>
        <div className="irow f" tabIndex={0} data-tip={`תודלק בגייט${s ? ` · ${usd(s.bought_usd)}` : ''}`}><Icon name="fuelup" /><span className="nm">תודלק</span><span className="n">{bought == null ? '—' : kg(bought)}</span></div>
        <div className="irow f" data-tip="מה-FMC או ממד הדלק, אחרי שעצרת בחניה">
          <Icon name="gate" /><span className="nm">נשאר ב-GATE</span>
          <span className="vx-in"><input id="f-remain" inputMode="decimal" placeholder="0" aria-label="דלק שנשאר ב-GATE, בק״ג" value={value.remain} onChange={(e) => onChange({ ...value, remain: e.target.value })} /><em>kg</em></span>
        </div>
        <div className="irow f tot" tabIndex={0} data-tip={s ? `${kg(s.burned_kg)} ק״ג × $${s.avg_usd_per_kg.toFixed(3)} = ${usd(s.cost_usd)}\nב-PUSHBACK היו ${kg(top)} ק״ג, להשוואה מול ה-FMC${planKg ? `\nתכנון ב-OFP: ${kg(planKg)} ק״ג` : ''}\nעובר לטיסה הבאה: ${usd(s.remain_usd)}` : 'יחושב אחרי שיוזנו כל הכמויות'}>
          <Icon name="burn" /><span className="nm">נשרף</span><span className="n">{s ? `${kg(s.burned_kg)} · $${kg(s.cost_usd)}` : '—'}</span>
        </div>
        {result.ok && result.warning && <div className="vx-note warn"><Icon name="warnx" /><span>{result.warning}</span></div>}
        {!result.ok && result.errors.length === 1 && /יותר|בלי כמות/.test(result.errors[0]) && <div className="vx-note bad"><Icon name="warnx" /><span>{result.errors[0]}</span></div>}
      </div>
    </div>
  );
}
