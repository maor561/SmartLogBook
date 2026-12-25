import Link from 'next/link';
import type { Base } from '@/lib/flight-view';
import type { AircraftStatus } from '@/lib/fleet';
import { CHECK_LABEL } from '@/lib/maintenance';
import { PayRepairButton } from '@/components/PayRepair';
import { Icon } from '@/components/Icon';
import { Arc, Route, Stat, Steps } from '@/components/Visual';
import type { OfpSummary } from '@/lib/ofp';
import { ddmm, hm, minsBetween, nf, usd, z } from '@/lib/format';
import { FlightTabs, Head, MilestoneAside, MonthAside, Recent } from './Parts';

// State 1 · no active flight (sketch s17).
export function IdleView({ base, justClosed = false }: { base: Base; justClosed?: boolean }) {
  const s = base.settings, c = base.crew, last = justClosed ? base.recent[0] : null;
  return (
    <div className="main">
      <div className="stack">
        {last && (
          <div className="panel vx-closed">
            <Icon name="ok" /><Route from={last.origin} to={last.dest} /><b className={last.profitCents < 0 ? 'neg' : 'pos'}><bdi className="ltr">{usd(last.profitCents)}</bdi></b><span className="muted">נרשמה בלוגבוק</span>
            {last.source !== 'historical' && <Link className="ico-btn end" href={`/logbook?card=${last.id}`} aria-label="סיכום כתמונה" data-tip="סיכום כתמונה"><Icon name="image" /></Link>}
          </div>
        )}
        <section className="panel an-card">
          <div className="vx-hero"><span><Icon name="doc" /></span><div><b>מחכה לתוכנית</b><span className="muted">מ-SimBrief, לבד</span></div></div>
          <Steps steps={[
            { icon: 'pin', name: <bdi>{c.icao}</bdi>, state: 'ok', tip: `הצוות ב-${c.name ?? c.icao}${c.since ? `, מאז ${ddmm(c.since)} ${z(c.since)}Z` : ''}\nתוכנית משדה אחר תחויב בהקפצת צוות` },
            { icon: 'doc', name: 'SimBrief', state: s.simbriefId ? 'wait' : 'warn', tip: s.simbriefId ? `${s.simbriefId}\nאין תוכנית מהשעות האחרונות` : 'חסר מזהה SimBrief בהגדרות' },
            { icon: 'signal', name: 'VATSIM', state: base.trackerError || !s.vatsimCid ? 'warn' : 'ok', tip: `CID ${s.vatsimCid ?? '—'}\n${base.trackerError ? `מעקב: ${base.trackerError}` : 'מנוע המעקב פעיל'}` },
          ]} />
        </section>
        <Recent rows={base.recent} />
      </div>
      <aside className="stack"><MonthAside base={base} /><MilestoneAside base={base} /></aside>
    </div>
  );
}

// State 2 · plan ready, waiting for VATSIM.
export function PlanView({ base, ofp, expiresInMin, positioningNm, aircraft = null }: {
  base: Base; ofp: OfpSummary; expiresInMin: number; positioningNm: number | null; aircraft?: AircraftStatus | null;
}) {
  // A check counts as close when this flight, or the next one of the same length, will cross it.
  const plannedAirH = (minsBetween(ofp.sched.off, ofp.sched.on) ?? 0) / 60;
  const soon = aircraft?.checks.find((c) => c.leftHours <= Math.max(5, plannedAirH * 2)), crosses = Boolean(soon && soon.leftHours <= plannedAirH);
  const down = aircraft?.grounded ?? null, nearest = aircraft?.checks[0], w = ofp.weights, complete = Boolean(w.mtow_kg && ofp.aircraft.seats);
  return (
    <div className="main">
      <div className="stack">
        <section className="panel">
          <FlightTabs active="flight" />
          <div className="vx-body">
            <Head ofp={ofp} tag={{ icon: 'doc', tone: 'plan', text: 'תוכנית', tip: `נוצרה ב-SimBrief ב-${z(ofp.generated_at)}Z` }}>
              <span className="x" tabIndex={0} data-tip="הזמן שנשאר עד שהתוכנית פגה"><Icon name="hour" /><bdi>{hm(expiresInMin)}</bdi></span>
            </Head>
            {down && (
              <div className="vx-repair">
                <Icon name="hard" /><div tabIndex={0} data-tip={`תיקון שלא שולם אחרי נחיתה קשה\nאפשר לטוס, אבל הטיסה לא תיסגר עד התשלום, או עד ${ddmm(down.dueAt)}`}><b>{down.registration} מושבת</b><Route from={down.origin} to={down.dest} /></div>
                <span className="end"><PayRepairButton id={down.id} cents={down.cents} long /></span>
              </div>
            )}
            <Arc from={ofp.origin.icao} to={ofp.dest.icao} done={0} label={`${nf(ofp.route_distance_nm)} NM`} sub={hm(minsBetween(ofp.sched.out, ofp.sched.in))} />
            <Steps steps={[
              positioningNm
                ? { icon: 'pin', name: <>הקפצה · {nf(positioningNm)} NM</>, state: 'warn', tip: `הצוות ב-${base.crew.icao}, והתוכנית יוצאת מ-${ofp.origin.icao}\nתחויב הקפצת צוות` }
                : { icon: 'pin', name: 'צוות', state: 'ok', tip: `הצוות ב-${ofp.origin.icao}\nאין הקפצה` },
              down ? { icon: 'plane', name: 'מושבת', state: 'bad', tip: 'יש תיקון שלא שולם' }
                : soon ? { icon: 'plane', name: <>{CHECK_LABEL[soon.kind]} · {crosses ? <bdi>{usd(soon.cents, false)}</bdi> : `${soon.leftHours.toFixed(1)}h`}</>, state: 'warn', tip: `${CHECK_LABEL[soon.kind]} בעוד ${soon.leftHours.toFixed(1)} שעות אוויר\n${crosses ? 'הטיסה הזאת תחצה את הסף ותחויב ב-' : 'הטיסה שתחצה את הסף תחויב ב-'}${usd(soon.cents, false)}` }
                : { icon: 'plane', name: 'מטוס', state: 'ok', tip: `${aircraft?.reg ?? 'אין רישום ב-OFP'}${aircraft ? ' כשיר' : ''}${nearest ? `\n${CHECK_LABEL[nearest.kind]} בעוד ${Math.round(nearest.leftHours)} שעות` : ''}` },
              { icon: 'weight', name: 'משקלים', state: complete ? 'ok' : 'warn', tip: complete ? 'משקלים ומושבים התקבלו מה-OFP' : 'חסרים משקלים או מושבים ב-OFP\nההוצאות האוטומטיות יחושבו חלקית' },
              { icon: 'signal', name: 'VATSIM', state: 'wait', tip: `התחבר עם CID ${base.settings.vatsimCid ?? '—'}${ofp.callsign ? ` ואות הקריאה ${ofp.callsign}` : ''}\nהמעקב יתחיל לבד` },
            ]} />
            <div className="stats six boxed">
              <Stat icon="pax" name="נוסעים" value={<>{nf(w.pax)} <small>/ {nf(ofp.aircraft.seats)}</small></>} />
              <Stat icon="cargo" name="מטען" tip="מטען משלם" value={<>{nf(w.freight_kg)} <small>kg</small></>} />
              <Stat icon="fuel" name="דלק" tip="הדלק המתוכנן ב-PUSHBACK" value={ofp.fuel?.plan_ramp_kg ? <>{(ofp.fuel.plan_ramp_kg / 1000).toFixed(1)} <small>t</small></> : '—'} />
              <Stat icon="weight" name="MTOW" value={w.mtow_kg ? <>{(w.mtow_kg / 1000).toFixed(1)} <small>t</small></> : '—'} />
              <Stat icon="clock" name="בלוק" tip="זמן בלוק מתוכנן" value={hm(minsBetween(ofp.sched.out, ofp.sched.in))} />
              <Stat icon="gate2" name="PUSHBACK" tip="PUSHBACK מתוכנן" value={<>{z(ofp.sched.out)}<small>Z</small></>} />
            </div>
          </div>
        </section>
        <div><Link className="btn vx-btn" href="/?manual=1" data-tip={`רק אם לא תתחבר ל-VATSIM בכלל\nבסוף תזין ארבעה זמנים`}><Icon name="edit" />טיסה ידנית</Link></div>
      </div>
      <aside className="stack"><MonthAside base={base} /><MilestoneAside base={base} /></aside>
    </div>
  );
}
