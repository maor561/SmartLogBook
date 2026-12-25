'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { compute } from '@/lib/engine';
import { missing, toEngineInput, TIME_LABEL, type Draft, type Times } from '@/lib/flight-input';
import type { FormView } from '@/lib/flight-view';
import { minsBetween, hm, nf, usd, z } from '@/lib/format';
import { closeFlight, discardFlight } from '../flight-actions';
import { Head, type Tag } from './Parts';
import { flightScore, scoreInput } from '@/lib/flight-score';
import { cabinRecord } from '@/lib/cabin/mood';
import { cabinFits } from '@/lib/cabin/sim';
import { Cabin } from './Cabin';
import { CHECK_LABEL, GROUND_DAYS, settle } from '@/lib/maintenance';
import { PayRepairButton } from '@/components/PayRepair';
import { Icon, type IconName } from '@/components/Icon';
import { FpmScale, Money, Panel, Score, TimeLine } from '@/components/Visual';
import { fuelBurn, fuelCalc, plannedBurn } from '@/lib/fuel-onboard';
import { FuelOnboard } from './FuelOnboard';
import { GsxFields } from './Gsx';

const KEYS = ['out', 'off', 'on', 'in'] as const;

// "HH:MM" → ISO, on the first date at or after `anchor` (flights cross midnight).
function toIso(hhmm: string, anchor: string | null): string | null {
  const m = /^(\d{1,2}):?(\d{2})$/.exec(hhmm.trim());
  if (!m || +m[1] > 23 || +m[2] > 59 || !anchor) return null;
  const a = new Date(anchor);
  const d = new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate(), +m[1], +m[2]));
  if (d.getTime() < a.getTime() - 6 * 3600e3) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString();
}

const num = (s: string) => (s.trim() === '' || Number.isNaN(Number(s.replace(/,/g, ''))) ? null : Number(s.replace(/,/g, '')));

function fpmHint(fpm: number | null, p: FormView['params']) {
  if (fpm == null) return null;
  const a = Math.abs(fpm), h = p.hardLanding;
  if (a <= h.freeUpToFpm) return ['go', a <= 200 ? 'נחיתה רכה · אין קנס' : 'נחיתה רגילה · אין קנס'];
  if (a <= h.visualUpToFpm) return ['warn', 'בדיקה ויזואלית · קנס'];
  if (a <= h.ammUpToFpm) return ['bad', 'בדיקת נחיתה קשה (AMM) · קנס'];
  return ['bad', 'בדיקה מבנית · קנס כבד'];
}

export function CompletionForm({ form, crewIcao }: { form: FormView; crewIcao: string }) {
  const router = useRouter();
  const { ofp, tracked, params } = form;
  const interrupted = form.trackerState === 'interrupted';
  const [hhmm, setHhmm] = useState<Record<string, string>>({ out: '', off: '', on: '', in: '' });
  // Start from the GSX costs entered during the flight, if any.
  const str = (v: number | null | undefined) => (v == null ? '' : String(v));
  const [money, setMoney] = useState({ fuel: str(form.draft?.fuel), ground: str(form.draft?.ground), catering: str(form.draft?.catering) });
  // Fuel on board (sketch s15): the amount bought (often entered during the flight), what is left at GATE,
  // and the tanks before refuelling when the previous flight of this registration did not record it.
  const [fuelKg, setFuelKg] = useState({ bought: str(form.draft?.fuelKg), remain: '', start: '' });
  const [fpmText, setFpmText] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, start] = useTransition();

  // Final times: measured ones are locked; the rest come from the inputs, each
  // anchored on the previous time (or the scheduled OUT for the first one).
  const times = useMemo(() => {
    const t: Times = { out: null, off: null, on: null, in: null };
    let anchor: string | null = ofp.sched.out ?? tracked.out;
    for (const k of KEYS) {
      t[k] = tracked[k] ?? toIso(hhmm[k], anchor);
      if (t[k]) anchor = t[k];
    }
    return t;
  }, [hhmm, tracked, ofp.sched.out]);

  const fpm = num(fpmText);
  // The fuel line is what this flight burned (ADR-062); the server runs the same function at closing.
  const fuel = fuelBurn(form.fuelStart, { startKg: num(fuelKg.start), boughtKg: num(fuelKg.bought), boughtUsd: num(money.fuel), remainKg: num(fuelKg.remain) },
    form.fuel?.usdPerKg ?? params.fuel.refUsdPerKg, plannedBurn(ofp.fuel));
  const draft: Draft = {
    ofp, times, fpm: fpm == null ? null : Math.round(fpm),
    manual: { fuel: fuel.ok ? fuel.state.cost_usd : null, ground: num(money.ground), catering: num(money.catering) },
    fuelCalc: fuel.ok ? fuelCalc(fuel.state) : undefined,
    fuelUsdPerKg: form.fuel?.usdPerKg ?? null, rating: form.rating,
    positioningNm: form.positioningNm, diversionNm: form.diverted ? form.diversionNm : null,
    airframeHoursBefore: form.aircraft?.airHours ?? null,
  };
  const gaps = fuel.ok ? missing(draft) : [...missing({ ...draft, manual: { ...draft.manual, fuel: 0 } }), ...fuel.errors];
  const input = toEngineInput(draft);
  // With a registration to ground, a hard landing is a repair request, not a line of this flight (ADR-060).
  const result = input ? settle(compute(params, input), Boolean(ofp.aircraft.reg)) : null;
  const fare = input ? compute(params, input).fare : null;
  const grounded = form.aircraft?.grounded ?? null;
  const hint = fpmHint(draft.fpm, params);
  // The cabin of a fully tracked flight adds the passenger mood to the score (ADR-061); the server computes the same record at closing.
  const cabin = form.air && cabinFits(ofp.aircraft.type, ofp.weights.pax) && times.out && times.off && times.on && times.in
    ? cabinRecord({ id: ofp.id, pax: ofp.weights.pax ?? 0, sched: ofp.sched }, times, form.air) : null;
  const score = flightScore(scoreInput(times, ofp.sched, draft.fpm, cabin));
  const allTracked = KEYS.every((k) => tracked[k]), someTracked = KEYS.some((k) => tracked[k]);
  // A time that rolled over to the next UTC day (e.g. IN 00:20 after ON 23:50) is flagged, so a typo stands out.
  const day0 = (times.out ?? ofp.sched.out ?? '').slice(0, 10);
  const nextDay = (iso: string | null) => Boolean(iso && day0 && iso.slice(0, 10) > day0);

  function submit() {
    setErrors([]);
    start(async () => {
      const r = await closeFlight({
        ofpId: ofp.id, manualMode: form.mode === 'manual', times, fpm: draft.fpm,
        manual: { ...draft.manual, fuel: num(money.fuel) },                  // the bill; the server works out what was burned
        fuel: { startKg: num(fuelKg.start), boughtKg: num(fuelKg.bought), remainKg: num(fuelKg.remain) },
      });
      if (!r.ok) setErrors(r.errors);
      else router.replace('/?closed=1');            // the flight screen confirms it and links to the picture
    });
  }
  function discard() {
    if (!confirm('למחוק את הטיסה? היא לא תירשם בלוגבוק.')) return;
    start(async () => {
      const r = await discardFlight(ofp.id);
      if (!r.ok) setErrors(r.errors); else router.replace('/');
    });
  }

  const tag: Tag = form.mode === 'tracked'
    ? { icon: 'gate', tone: 'warn', text: 'בחניה', tip: 'ממתינה להשלמה' }
    : interrupted ? { icon: 'signal', tone: 'bad', text: 'קטועה', tip: `החיבור אבד ב-${z(form.disconnectedAt)}Z ולא חזר תוך 30 דקות` } : { icon: 'edit', tone: 'warn', text: 'ידנית', tip: 'השלמה ידנית' };

  // Everything the closing needs, one icon each: green when it is there.
  const need: [IconName, string, boolean][] = [
    ...KEYS.map((k): [IconName, string, boolean] => [({ out: 'gate2', off: 'takeoff', on: 'land', in: 'gate' } as const)[k], TIME_LABEL[k], Boolean(times[k])]),
    ['fuelup', 'תדלוק: כמות ומחיר', num(fuelKg.bought) != null && num(money.fuel) != null], ['ground', 'צוות קרקע', num(money.ground) != null], ['food', 'קייטרינג', num(money.catering) != null],
    ['fuel', 'דלק במכלים', fuel.ok], ['gauge', 'FPM', draft.fpm != null],
  ];
  const priced = [
    fare != null && `${nf(ofp.weights.pax)} נוסעים × $${fare}`,
    `תעריפים גרסה ${form.rateSetId}`,
    fuel.ok && fuel.state.avg_usd_per_kg > 0 ? `תוספת דלק לפי GSX, $${fuel.state.avg_usd_per_kg.toFixed(2)} לק״ג` : form.fuel ? `תוספת דלק לפי EIA, $${form.fuel.usdPerKg.toFixed(2)} לק״ג` : 'בלי מחיר EIA: תוספת 0%',
    form.rating != null ? `דירוג ${form.rating.toFixed(1)}` : 'דירוג בבנייה: נייטרלי',
  ].filter(Boolean).join('\n');

  return (
    <div className="main wide">
      {/* The passengers are still getting off (sketch s14): the cabin stays, over the whole width, until the last one is out. */}
      {form.mode === 'tracked' && form.air && (
        <Cabin ofp={ofp} outAt={tracked.out} offAt={tracked.off} onAt={tracked.on} inAt={tracked.in} air={form.air} destName={form.actual?.name ?? null} />
      )}
      <div className="stack">
        <section className="panel an-card">
          <Head ofp={ofp} tag={tag} route actual={form.diverted ? form.actual : null}>
            <span className={`vx-sig ${allTracked ? 'pos' : 'wrn'}`} tabIndex={0} data-tip={allTracked ? 'נעקבה במלואה ב-VATSIM\nהזמנים נעולים' : someTracked ? 'תירשם כחלקית\nהזמנים שנמדדו נעולים' : 'תירשם כידנית'}><Icon name={allTracked ? 'signal' : someTracked ? 'half' : 'edit'} /></span>
          </Head>

          {form.diverted && form.actual && (
            <div className="vx-note warn"><Icon name="divert" /><span>נחתת ב-<bdi>{form.actual.icao}</bdi> במקום <bdi>{ofp.dest.icao}</bdi>: תתווסף הוצאת הסטה, והטיסה הבאה יוצאת מ-<bdi>{form.actual.icao}</bdi></span></div>
          )}
          {grounded && (
            <div className="vx-repair">
              <Icon name="hard" /><div tabIndex={0} data-tip="תיקון שלא שולם אחרי נחיתה קשה"><b>{grounded.registration} מושבת</b><span className="muted">אי אפשר לסגור עד התשלום</span></div>
              <span className="end"><PayRepairButton id={grounded.id} cents={grounded.cents} long /></span>
            </div>
          )}
          {interrupted && <div className="vx-note bad"><Icon name="signal" /><span>החיבור אבד ב-<bdi>{z(form.disconnectedAt)}Z</bdi> ולא חזר. השלם את הזמנים החסרים, או מחק את הטיסה.</span></div>}

          <TimeLine sched={ofp.sched} times={times} source={KEYS.map((k) => (tracked[k] ? 'v' : 'm')).join('')}
            edit={allTracked ? undefined : (k) => tracked[k] ? null : (
              <span className={`vx-in time${nextDay(times[k]) ? ' warn' : ''}`} data-tip={nextDay(times[k]) ? `${TIME_LABEL[k]} · למחרת (+1 יום)` : `${TIME_LABEL[k]}, שעון UTC`}><input inputMode="numeric" placeholder="HH:MM" aria-label={`${TIME_LABEL[k]}, שעון UTC`} value={hhmm[k]} onChange={(e) => setHhmm({ ...hhmm, [k]: e.target.value })} /></span>
            )} />
          <div className="vx-facts mid"><span tabIndex={0} data-tip="זמן בלוק"><Icon name="clock" /><bdi>{hm(minsBetween(times.out, times.in))}</bdi></span><span tabIndex={0} data-tip="זמן באוויר"><Icon name="plane" /><bdi>{hm(minsBetween(times.off, times.on))}</bdi></span></div>
        </section>

        <Panel icon="coin" name="GSX">
          <GsxFields value={{ fuelKg: fuelKg.bought, ...money }} onChange={({ fuelKg: bought, ...m }) => { setMoney(m); setFuelKg({ ...fuelKg, bought }); }} />
        </Panel>

        <Panel icon="fuel" name="דלק במכלים" end={fuel.ok && !fuel.warning ? <span className="pos" tabIndex={0} data-tip="השריפה קרובה לתכנון"><Icon name="ok" /></span> : null}>
          <FuelOnboard start={form.fuelStart} reg={ofp.aircraft.reg} value={fuelKg} onChange={setFuelKg} result={fuel} planKg={plannedBurn(ofp.fuel)} />
        </Panel>

        <Panel icon="land" name="נחיתה" end={hint && <span className={{ go: 'pos', warn: 'wrn', bad: 'neg' }[hint[0]]}>{hint[1]}</span>}>
          <div className="vx-land"><span className="vx-in"><input id="fpm" inputMode="numeric" placeholder="-000" aria-label="FPM בנגיעה" value={fpmText} onChange={(e) => setFpmText(e.target.value)} /><em>FPM</em></span><FpmScale fpm={draft.fpm} /></div>
        </Panel>
      </div>

      <aside className="stack">
        {score && <section className="panel an-card"><Score score={score} /></section>}
        <section className="panel an-card">
          {result ? (
            <Money lines={result.lines.map((l) => ({
              code: l.code, cents: l.amountCents, source: l.source, mark: l.code === 'maintenance_check',
              tip: l.code === 'tickets' ? priced : l.code === 'maintenance_check' ? `${CHECK_LABEL[l.calc.kind as 'light' | 'medium'] ?? ''} · המטוס חצה ${l.calc.atHours} שעות אוויר` : l.code === 'positioning' ? `הצוות היה ב-${crewIcao}` : undefined,
            }))} note={<>{!(fuel.ok && draft.manual.ground != null && draft.manual.catering != null) && <div className="vx-note warn"><Icon name="hour" /><span>זמני: חסרים {[!fuel.ok && 'דלק', draft.manual.ground == null && 'קרקע', draft.manual.catering == null && 'קייטרינג'].filter(Boolean).join(', ')}</span></div>}{result.repair && <div className="vx-note bad"><Icon name="hard" /><span>תיקון של <bdi>{usd(result.repair.cents, false)}</bdi> ייפתח בסגירה, והמטוס יושבת עד {GROUND_DAYS} ימים</span></div>}</>} />
          ) : <div className="vx-note"><Icon name="clock" /><span>יחושב אחרי שיהיו זמנים</span></div>}
        </section>
        <button type="button" className="btn btn-primary vx-btn wide" disabled={pending || gaps.length > 0 || Boolean(grounded)} data-tip={grounded ? 'המטוס מושבת: שלם את התיקון כדי לסגור' : gaps.length ? `חסרים: ${gaps.join(', ')}` : 'אחרי הסגירה הסכומים ננעלים'} onClick={submit}>
          <Icon name="lock" />{pending ? 'שומר…' : 'סגור ורשום בלוגבוק'}
        </button>
        <div className="vx-need" role="status" aria-label={gaps.length ? `חסרים: ${gaps.join(', ')}` : 'הכול מוכן לסגירה'}>
          {need.map(([icon, name, ok]) => <span key={icon} className={ok ? 'pos' : 'wrn'} tabIndex={0} data-tip={ok ? name : `חסר: ${name}`}><Icon name={icon} /></span>)}
        </div>
        {interrupted && <button type="button" className="btn btn-ghost-bad vx-btn" disabled={pending} onClick={discard}><Icon name="trash" />מחק טיסה</button>}
        {errors.length > 0 && <div className="vx-note bad" role="alert"><Icon name="warnx" /><span>{errors.join(' · ')}</span></div>}
      </aside>
    </div>
  );
}
