'use client';

import dynamic from 'next/dynamic';
import { useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  applyFilters, filtersToQuery, summarize, tagsOf, SOURCE_LABEL, TAG_LABEL,
  type Filters, type LogFlight, type Period, type Tag,
} from '@/lib/logbook-filter';
import { TIME_LABEL } from '@/lib/flight-input';
import { scoreInput, scoreOf, ON_TIME_MIN } from '@/lib/flight-score';
import { Icon, type IconName } from '@/components/Icon';
import { FpmDot, FpmScale, Money, plus, Route, Score, Stat, TimeLine, toneClass } from '@/components/Visual';
import { FlightCardDialog } from './FlightCard';
import { FuelOnboard, type FuelKgText } from '../flight/FuelOnboard';
import { fuelBurn, type FuelStart } from '@/lib/fuel-onboard';
import type { ApPoint } from '@/lib/logbook';
import { ddmm, hm, kusd, nf, usd, z } from '@/lib/format';
import { deleteFlightAction, editFlightAction, importBackupAction } from './actions';

const RouteMap = dynamic(() => import('./RouteMap').then((m) => m.RouteMap), { ssr: false, loading: () => <div className="lb-empty">טוען מפה…</div> });

const PERIODS: [Period, string][] = [['m', 'החודש'], ['q', '3 חודשים'], ['y', 'השנה'], ['all', 'הכל'], ['custom', 'מותאם…']];
const SOURCE_ICON: Record<LogFlight['source'], IconName> = { tracked: 'signal', partial: 'half', manual: 'edit', historical: 'history' };
const TAG_ICON: Record<Tag, IconName> = { div: 'divert', pos: 'hop', hard: 'hard', loss: 'loss', edited: 'pencil' };
const KEYS = ['out', 'off', 'on', 'in'] as const;

type Props = { flights: LogFlight[]; airports: Record<string, ApPoint>; home: string; initial: Filters; openCard?: number | null };

export function Logbook({ flights, airports, home, initial, openCard = null }: Props) {
  const router = useRouter();
  const [f, setF] = useState<Filters>(initial);
  const [now] = useState(() => new Date());
  const [view, setView] = useState<'list' | 'map'>('list');
  // `?card=<id>` (the link shown right after closing a flight) opens that flight with its picture.
  const linked = openCard != null && flights.some((x) => x.id === openCard && x.source !== 'historical') ? openCard : null;
  const [selId, setSelId] = useState<number | null>(linked ?? flights[0]?.id ?? null);
  const [cardId, setCardId] = useState<number | null>(linked);
  const cardFlight = flights.find((x) => x.id === cardId) ?? null;
  const [drawer, setDrawer] = useState(false);

  const list = useMemo(() => applyFilters(flights, f, now), [flights, f, now]);
  const sum = summarize(list);
  // Profits and losses share one scale; flights from the old system have no costs of their own and are left out of it.
  const scale = useMemo(() => {
    const own = list.filter((x) => x.source !== 'historical').map((x) => x.profitCents);
    return { up: Math.max(1, ...own), down: Math.max(0, ...own.map((v) => -v)) };
  }, [list]);
  const sel = flights.find((x) => x.id === selId) ?? null;
  const airportsUsed = useMemo(() => [...new Set(flights.flatMap((x) => [x.origin, x.dest]))].sort(), [flights]);
  const aircraft = useMemo(() => [...new Set(flights.map((x) => x.aircraft).filter(Boolean) as string[])].sort(), [flights]);
  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const q = filtersToQuery(f);

  // Keep the URL in step so a reload (or a shared link) keeps the filters.
  function update(next: Filters) {
    setF(next);
    const s = filtersToQuery(next);
    window.history.replaceState(null, '', s ? `/logbook?${s}` : '/logbook');
  }

  return (
    <div className="vx-stack">
      <div className="panel toolbar vx-toolbar">
        <label className="search"><Icon name="search" /><input value={f.q} onChange={(e) => update({ ...f, q: e.target.value })} placeholder="ELY · LLBG · N738" aria-label="חיפוש: אות קריאה, ICAO, רישום" /></label>
        <div className="seg" role="group" aria-label="תקופה">
          {PERIODS.map(([p, label]) => <button key={p} type="button" aria-pressed={f.period === p} onClick={() => update({ ...f, period: p })}>{label}</button>)}
        </div>
        {f.period === 'custom' && (
          <>
            <input type="date" className="date-in" value={f.from} onChange={(e) => update({ ...f, from: e.target.value })} aria-label="מתאריך" />
            <input type="date" className="date-in" value={f.to} onChange={(e) => update({ ...f, to: e.target.value })} aria-label="עד תאריך" />
          </>
        )}
        <select className="sel" value={f.airport} onChange={(e) => update({ ...f, airport: e.target.value })} aria-label="שדה">
          <option value="">כל השדות</option>
          {airportsUsed.map((a) => <option key={a} value={a}>{a}{airports[a]?.name ? ` · ${airports[a].name}` : ''}</option>)}
        </select>
        <select className="sel" value={f.aircraft} onChange={(e) => update({ ...f, aircraft: e.target.value })} aria-label="מטוס">
          <option value="">כל המטוסים</option>
          {aircraft.map((a) => <option key={a}>{a}</option>)}
        </select>
        <div className="tb-end">
          <button type="button" className="ico-btn" aria-pressed={view === 'list'} aria-label="רשימה" data-tip="רשימה" onClick={() => setView('list')}><Icon name="list" /></button>
          <button type="button" className="ico-btn" aria-pressed={view === 'map'} aria-label="מפה" data-tip="מפה" onClick={() => setView('map')}><Icon name="map" /></button>
          <a className="ico-btn" href={`/api/logbook/export${q ? `?${q}` : ''}`} aria-label="ייצוא לאקסל" data-tip="ייצוא לאקסל"><Icon name="down" /></a>
          <ImportButton onDone={() => router.refresh()} />
        </div>
        <div className="tb-row">
          {(['tracked', 'partial', 'manual', 'historical'] as const).map((s) => (
            <button key={s} type="button" className="tgl" aria-pressed={f.sources.includes(s)} onClick={() => update({ ...f, sources: toggle(f.sources, s) })}><Icon name={SOURCE_ICON[s]} />{SOURCE_LABEL[s]}</button>
          ))}
          <span className="vx-sep" aria-hidden />
          {(Object.keys(TAG_LABEL) as Tag[]).map((t) => (
            <button key={t} type="button" className="tgl" aria-pressed={f.tags.includes(t)} onClick={() => update({ ...f, tags: toggle(f.tags, t) })}><Icon name={TAG_ICON[t]} />{TAG_LABEL[t]}</button>
          ))}
        </div>
      </div>

      <section className="panel stats five">
        <Stat icon="plane" name="טיסות" value={sum.flights} />
        <Stat icon="clock" name="שעות" tip="שעות בלוק" value={hm(sum.blockMin)} />
        <Stat icon="coin" name="רווח" tip={`רווח נקי ${usd(sum.profitCents, false)}`} value={kusd(sum.profitCents)} />
        <Stat icon="trend" name="לטיסה" tip="רווח ממוצע לטיסה" value={sum.avgCents == null ? '—' : kusd(sum.avgCents)} />
        <Stat icon="pax" name="נוסעים" value={nf(sum.pax)} />
      </section>

      {view === 'list' ? (
        <div className="vx-lb">
          <section className="panel vx-list">
            {flights.length === 0 ? (
              <div className="lb-empty">הלוגבוק ריק. טיסות שייסגרו במסך ״טיסה״ יופיעו כאן.</div>
            ) : (
              <>
                <div className="vx-lr hd" aria-hidden>
                  <Icon name="cal" /><Icon name="nav" /><span className="hide-m"><Icon name="clock" /></span><span className="hide-m"><Icon name="seat" /></span><span className="hide-m"><Icon name="ontime" /></span>
                  <Icon name="land" /><span className="hide-m"><Icon name="star" /></span><span className="hide-m"><Icon name="tag2" /></span><span className="pl"><Icon name="coin" /></span>
                </div>
                {list.map((x) => <FlightRow key={x.id} f={x} on={x.id === selId} scale={scale} onSelect={() => { setSelId(x.id); setDrawer(true); }} />)}
              </>
            )}
            {flights.length > 0 && list.length === 0 && <div className="lb-empty">אין טיסות שעונות על הסינון</div>}
          </section>
          <aside className={`panel detail${drawer ? ' open' : ''}`}>
            {sel ? <Detail key={sel.id} f={sel} airports={airports} onClose={() => setDrawer(false)} onDeleted={() => { setSelId(null); setDrawer(false); router.refresh(); }} onSaved={() => router.refresh()} onCard={() => setCardId(sel.id)} />
              : <div className="lb-empty">בחר טיסה מהרשימה</div>}
          </aside>
        </div>
      ) : (
        <section className="panel vx-map"><RouteMap list={list} airports={airports} home={home} /></section>
      )}
      {cardFlight && <FlightCardDialog key={cardFlight.id} flight={cardFlight} airports={airports} onClose={() => setCardId(null)} />}
    </div>
  );
}

// Where the flight came from, and what was special about it.
function Marks({ f }: { f: LogFlight }) {
  return (
    <span className="vx-marks">
      <span data-tip={SOURCE_LABEL[f.source]} role="img" aria-label={SOURCE_LABEL[f.source]}><Icon name={SOURCE_ICON[f.source]} /></span>
      {tagsOf(f).filter((t) => t !== 'loss').map((t) => <span key={t} className={t === 'hard' ? 'neg' : 'wrn'} data-tip={TAG_LABEL[t]} role="img" aria-label={TAG_LABEL[t]}><Icon name={TAG_ICON[t]} /></span>)}
    </span>
  );
}

function FlightRow({ f, on, scale, onSelect }: { f: LogFlight; on: boolean; scale: { up: number; down: number }; onSelect: () => void }) {
  const old = f.source === 'historical', late = scoreInput(f.times, f.sched, null).depLateMin, score = scoreOf(f);
  const all = scale.up + scale.down, axis = (scale.down / all) * 100, w = (Math.abs(f.profitCents) / all) * 100, loss = f.profitCents < 0;
  return (
    <button type="button" className={`vx-lr${on ? ' on' : ''}${old ? ' old' : ''}`} aria-current={on || undefined} onClick={onSelect}>
      <span className="muted">{ddmm(f.date)}</span>
      <Route from={f.origin} to={f.dest} />
      <span className="hide-m">{hm(f.blockMin)}</span>
      <span className="hide-m">{f.pax != null && f.seats ? <span className="vx-seats" data-tip={`${f.pax} מתוך ${f.seats}`}><i style={{ width: `${Math.min(100, (f.pax / f.seats) * 100)}%` }} /></span> : null}</span>
      <span className="hide-m">{old || late == null ? <span className="muted">·</span> : late > ON_TIME_MIN ? <b className="neg ltr">{plus(late)}′</b> : <span className="pos" data-tip={`${plus(late)}′ מהתכנון`}><Icon name="ok" /></span>}</span>
      <FpmDot fpm={f.fpm} />
      <span className="hide-m">{score ? <b className={toneClass(score.total)}>{score.total.toFixed(1)}</b> : <span className="muted">·</span>}</span>
      <span className="hide-m"><Marks f={f} /></span>
      <span className="pl">
        <span className="dbar hide-m">{!old && <>{scale.down > 0 && <s style={{ insetInlineStart: `${axis}%` }} />}<i className={loss ? 'neg-bg' : 'pos-bg'} style={{ width: `${w}%`, insetInlineStart: `${loss ? axis - w : axis}%` }} /></>}</span>
        <b className={loss ? 'neg' : 'pos'}><bdi className="ltr">{kusd(f.profitCents)}</bdi></b>
      </span>
    </button>
  );
}

// ---------- detail drawer

function Detail({ f, airports, onClose, onDeleted, onSaved, onCard }: {
  f: LogFlight; airports: Record<string, ApPoint>; onClose: () => void; onDeleted: () => void; onSaved: () => void; onCard: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, start] = useTransition();
  const old = f.source === 'historical', score = scoreOf(f);
  const place = (icao: string) => airports[icao]?.name;

  function remove() {
    if (!confirm(`למחוק את ${f.callsign ?? 'הטיסה'} (${f.origin} ← ${f.dest})? היא תימחק מהלוגבוק ומכל הסיכומים.`)) return;
    start(async () => { const r = await deleteFlightAction(f.id); if (r.ok) onDeleted(); else setErrors(r.errors); });
  }

  return (
    <>
      <div className="vx-dh">
        <div>
          <Route big from={f.origin} to={f.dest} planned={f.plannedDest} />
          <span className="muted">{[place(f.origin), place(f.dest)].filter(Boolean).length === 2 && <><bdi>{place(f.origin)}</bdi> ← <bdi>{place(f.dest)}</bdi><br /></>}
            {new Date(f.date).toISOString().slice(0, 10).split('-').reverse().join('.')} · <bdi>{[f.callsign, f.aircraft, f.reg].filter(Boolean).join(' · ')}</bdi></span>
          <Marks f={f} />
        </div>
        <span className="acts">
          {f.editable && <button type="button" className="ico-btn" aria-pressed={editing} aria-label="ערוך נתונים ידניים" data-tip="ערוך נתונים ידניים" onClick={() => setEditing(!editing)}><Icon name="edit" /></button>}
          {!old && <button type="button" className="ico-btn" aria-label="סיכום כתמונה" data-tip="סיכום כתמונה" onClick={onCard}><Icon name="image" /></button>}
          <button type="button" className="ico-btn neg" disabled={pending} aria-label="מחק טיסה" data-tip="מחק טיסה" onClick={remove}><Icon name="trash" /></button>
          <button type="button" className="ico-btn d-close" aria-label="סגור" onClick={onClose}>✕</button>
        </span>
      </div>
      {errors.length > 0 && <div className="pb err" role="alert">{errors.join(' · ')}</div>}

      {editing ? (
        <EditForm f={f} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); onSaved(); }} />
      ) : (
        <div className="vx-db">
          {score && <Score score={score} />}
          {old ? <div className="vx-note"><Icon name="history" /><span>מהמערכת הישנה: אין זמני בלוק</span></div> : <TimeLine sched={f.sched} times={f.times} source={f.timesSource} />}
          <div className="vx-facts">
            <span tabIndex={0} data-tip={`בלוק ${hm(f.blockMin)} · באוויר ${hm(f.airMin)}`}><Icon name="clock" /><bdi>{hm(f.blockMin)}</bdi></span>
            <span tabIndex={0} data-tip={`${nf(f.pax)} נוסעים${f.seats ? ` מתוך ${f.seats}` : ''}`}><Icon name="pax" /><bdi>{nf(f.pax)}</bdi></span>
            <span tabIndex={0} data-tip="מרחק, NM"><Icon name="dist" /><bdi>{nf(f.distanceNm)}</bdi></span>
            <span tabIndex={0} data-tip="מטען, ק״ג"><Icon name="cargo" /><bdi>{nf(f.cargoKg)}</bdi></span>
            <span tabIndex={0} data-tip="FPM בנגיעה"><Icon name="land" /><bdi className="ltr">{f.fpm ?? '—'}</bdi></span>
          </div>
          {f.fpm != null && <FpmScale fpm={f.fpm} />}
          <Money lines={f.lines.map((l) => ({ ...l, tip: l.code === 'tickets' && f.pax ? `${nf(f.pax)} נוסעים × ${usd(l.cents / f.pax, false)}` : l.code === 'fuel' && f.fuel ? `${nf(Math.round(f.fuel.burned_kg))} ק״ג × $${f.fuel.avg_usd_per_kg.toFixed(2)}` : undefined }))}
            note={f.repair && <div className="vx-note bad"><Icon name="hard" /><span>תיקון של <bdi>{usd(f.repair.cents, false)}</bdi> מחכה לתשלום במסך הצי</span></div>} />
          {f.editedAt && <div className="vx-note"><Icon name="pencil" /><span>נערכה {ddmm(f.editedAt)} · תעריפים {f.rateSetId}</span></div>}
        </div>
      )}
    </>
  );
}

// ---------- edit (ADR-021): GSX amounts, FPM, manually entered times only

const hhmmOf = (iso: string | null) => (iso ? z(iso) : '');
function withTime(iso: string, hhmm: string): string | null {
  const m = /^(\d{1,2}):?(\d{2})$/.exec(hhmm.trim());
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  const d = new Date(iso);
  d.setUTCHours(+m[1], +m[2], 0, 0);
  return d.toISOString();
}

function EditForm({ f, onCancel, onSaved }: { f: LogFlight; onCancel: () => void; onSaved: () => void }) {
  const manualOf = (code: string) => { const l = f.lines.find((x) => x.code === code && x.source === 'manual'); return l ? String(-l.cents / 100) : ''; };
  const num = (s: string) => (s.trim() === '' || Number.isNaN(Number(s)) ? null : Number(s));
  // On a flight with fuel on board the fuel line is what was burned; the field edits the bill (ADR-062).
  const fs0 = f.fuel ?? null;
  const [money, setMoney] = useState({ fuel: fs0 ? String(fs0.bought_usd) : manualOf('fuel'), ground: manualOf('ground_handling'), catering: manualOf('catering') });
  const [fuelKg, setFuelKg] = useState<FuelKgText>({ bought: fs0 ? String(fs0.bought_kg) : '', remain: fs0 ? String(fs0.remain_kg) : '', start: fs0 ? String(fs0.start_kg) : '' });
  const fuelStartOf: FuelStart | null = fs0 && fs0.start_from != null ? { kg: fs0.start_kg, usd: fs0.start_usd, from: { id: fs0.start_from, label: 'הטיסה הקודמת' } } : null;
  const fuelPreview = fs0 ? fuelBurn(fuelStartOf, { startKg: num(fuelKg.start), boughtKg: num(fuelKg.bought), boughtUsd: num(money.fuel), remainKg: num(fuelKg.remain) },
    fs0.start_kg > 0 && fs0.start_usd > 0 ? fs0.start_usd / fs0.start_kg : 1.51, fs0.plan_kg) : null;
  const [fpm, setFpm] = useState(f.fpm == null ? '' : String(f.fpm));
  const [times, setTimes] = useState<Record<string, string>>(Object.fromEntries(KEYS.map((k) => [k, hhmmOf(f.times[k])])));
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, start] = useTransition();
  const ts = f.timesSource ?? 'vvvv';

  function save() {
    // Same calendar day as stored; editing moves the clock time only.
    const t = Object.fromEntries(KEYS.map((k) => [k, f.times[k] ? withTime(f.times[k]!, times[k]) : null])) as Record<(typeof KEYS)[number], string | null>;
    start(async () => {
      const r = await editFlightAction(f.id, {
        times: { out: t.out, off: t.off, on: t.on, in: t.in },
        fpm: num(fpm) == null ? null : Math.round(num(fpm)!),
        fuel: num(money.fuel), ground: num(money.ground), catering: num(money.catering),
        fuelKg: fs0 ? { start: num(fuelKg.start), bought: num(fuelKg.bought), remain: num(fuelKg.remain) } : undefined,
      });
      if (r.ok) onSaved(); else setErrors(r.errors);
    });
  }

  return (
    <div className="d-sec">
      <div className="form">
        <div className="small">אפשר לשנות רק מה שהוזן ידנית. ספר החשבונות יחושב מחדש לפי התעריפים של יום הסגירה (גרסה {f.rateSetId}).</div>
        {ts.includes('m') && (
          <>
            <div className="fgroup-title">זמנים שהוזנו ידנית · UTC</div>
            <div className="fields">
              {KEYS.map((k, i) => (
                <div key={k} className="ff">
                  <label>{TIME_LABEL[k]}</label>
                  {ts[i] === 'm'
                    ? <div className="in"><input inputMode="numeric" value={times[k]} onChange={(e) => setTimes({ ...times, [k]: e.target.value })} /></div>
                    : <div className="in locked"><b>{z(f.times[k])}</b></div>}
                </div>
              ))}
            </div>
          </>
        )}
        <div className="fgroup-title">מ-GSX Pro</div>
        <div className="fields f3">
          {([['fuel', fs0 ? 'דלק שתודלק' : 'דלק'], ['ground', 'צוות קרקע'], ['catering', 'קייטרינג']] as const).map(([k, label]) => (
            <div key={k} className="ff"><label>{label}</label>
              {k === 'fuel' && fs0 && <div className="in" style={{ marginBottom: 6 }}><span className="u">ק״ג</span><input inputMode="decimal" aria-label="דלק שתודלק בק״ג" value={fuelKg.bought} onChange={(e) => setFuelKg({ ...fuelKg, bought: e.target.value })} /></div>}
              <div className="in"><span className="u">$</span><input inputMode="decimal" value={money[k]} onChange={(e) => setMoney({ ...money, [k]: e.target.value })} /></div></div>
          ))}
        </div>
        {fs0 && fuelPreview && (
          <FuelOnboard start={fuelStartOf} reg={f.reg} value={fuelKg} onChange={setFuelKg} result={fuelPreview} startEditable={fs0.start_from == null} />
        )}
        <div className="fields"><div className="ff"><label>FPM בנגיעה</label><div className="in"><input inputMode="numeric" value={fpm} onChange={(e) => setFpm(e.target.value)} /></div></div></div>
      </div>
      <div className="d-actions">
        <button type="button" className="btn btn-sm btn-primary" disabled={pending} onClick={save}>{pending ? 'שומר…' : 'שמור וחשב מחדש'}</button>
        <button type="button" className="btn btn-sm" onClick={onCancel}>ביטול</button>
      </div>
      {errors.length > 0 && <div className="pb err">{errors.join(' · ')}</div>}
    </div>
  );
}

// ---------- restore (ADR-013)

function ImportButton({ onDone }: { onDone: () => void }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <button type="button" className="ico-btn" aria-label="שחזור מגיבוי" data-tip="שחזור מגיבוי" onClick={() => { setMsg(null); dlg.current?.showModal(); }}><Icon name="up" /></button>
      <dialog ref={dlg} className="dlg">
        <form action={(fd) => start(async () => {
          const r = await importBackupAction(fd);
          setMsg(r.ok ? { ok: true, text: r.message ?? 'בוצע' } : { ok: false, text: r.errors.join(' · ') });
          if (r.ok) onDone();
        })}>
          <div className="dh">שחזור מגיבוי</div>
          <div className="db">
            <div className="small">רק קובץ Excel שיוצא מ-SmartLogBook ולא שונה. טיסות שכבר בלוגבוק לא משתנות; רק טיסות שנמחקו חוזרות. אי אפשר ליצור כך טיסות חדשות (ADR-013).</div>
            <input type="file" name="file" accept=".xlsx" required />
            {msg && <div className={msg.ok ? 'ok' : 'err'}>{msg.text}</div>}
          </div>
          <div className="df">
            <button type="submit" className="btn btn-sm btn-primary" disabled={pending}>{pending ? 'משחזר…' : 'שחזר'}</button>
            <button type="button" className="btn btn-sm" onClick={() => dlg.current?.close()}>סגור</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
