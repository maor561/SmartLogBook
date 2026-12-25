'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useTracker } from '@/components/TrackerProvider';
import { Icon, type IconName } from '@/components/Icon';
import { Arc, Panel, Pill, Stat, TimeLine } from '@/components/Visual';
import type { DraftCosts, TrackerDoc } from '@/lib/flight-view';
import { DraftCostsPanel } from './DraftCosts';
import type { OfpSummary } from '@/lib/ofp';
import { distanceNm } from '@/lib/geo';
import { hm, minsBetween, nf, z } from '@/lib/format';
import { FlightTabs, Head, type Tag } from './Parts';
import { Cabin } from './Cabin';
import { cabinFits } from '@/lib/cabin/sim';

const PHASES: [string, IconName][] = [['בגייט', 'gate2'], ['הסעה', 'taxi'], ['באוויר', 'plane'], ['לגייט', 'taxi'], ['בחניה', 'gate']];
const INDEX: Record<string, number> = { armed: 0, taxi_out: 1, airborne: 2, taxi_in: 3, arrived: 4 };
const TAG: Record<string, Tag> = {
  armed: { icon: 'gate2', tone: 'go', text: 'בגייט' }, taxi_out: { icon: 'taxi', tone: 'go', text: 'בהסעה' }, airborne: { icon: 'plane', tone: 'go', text: 'באוויר' },
  taxi_in: { icon: 'taxi', tone: 'go', text: 'הסעה לגייט' }, arrived: { icon: 'gate', tone: 'go', text: 'בחניה' },
};
const DISC: Tag = { icon: 'signal', tone: 'warn', text: 'מנותק' };

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(id); }, [ms]);
  return now;
}

// States 3 (live) and 4 (disconnected). Server gives the first snapshot; the
// tracker context keeps it fresh without reloading the page.
export function LiveView({ initial, ofp, draft, destName = null }: { initial: TrackerDoc; ofp: OfpSummary; draft: DraftCosts | null; destName?: string | null }) {
  const live = useTracker().tracker;
  const t = live && live.ofp?.id === ofp.id ? live : initial;
  const now = useNow();
  const disc = t.state === 'disconnected';
  const phaseState = disc ? t.prev_state ?? 'airborne' : t.state;
  const idx = INDEX[phaseState] ?? 0;
  const s = t.last;

  const o = ofp.origin, d = ofp.dest;
  const total = o.lat != null && d.lat != null ? distanceNm(o.lat, o.lon!, d.lat, d.lon!) : null;
  const flown = s && o.lat != null ? distanceNm(o.lat, o.lon!, s.lat, s.lon) : null;
  const left = s && d.lat != null ? distanceNm(s.lat, s.lon, d.lat, d.lon!) : null;
  const done = idx <= 1 ? 0 : idx >= 3 ? 1 : total && flown != null && left != null && flown + left > 0 ? flown / (flown + left) : 0;
  const etaOn = !disc && phaseState === 'airborne' && left != null && s && s.gs_kt > 60 ? new Date(now + (left / s.gs_kt) * 3600e3).toISOString() : null;
  const times = [null, t.out_at, t.off_at, t.on_at, t.in_at];
  const seenAgo = t.last_seen_at ? Math.round((now - Date.parse(t.last_seen_at)) / 1000) : null;

  const deadline = t.disconnected_at ? Date.parse(t.disconnected_at) + 30 * 60e3 : null;
  const remain = deadline ? Math.max(0, deadline - now) : null;


  return (
    <div className="stack">
      <section className="panel">
        {t.state === 'armed' && <FlightTabs active="flight" />}
        <div className="vx-body">
          <Head ofp={ofp} tag={disc ? DISC : TAG[t.state] ?? TAG.airborne}>
            {t.joined && <Pill icon="half" tone="warn" tip={'הצטרפת באמצע הטיסה\nהיא תירשם כחלקית'}>חלקית</Pill>}
            {!disc && seenAgo != null && <span className={`vx-sig ${seenAgo < 150 ? 'pos' : 'wrn'}`} tabIndex={0} data-tip={`VATSIM · עודכן לפני ${seenAgo < 90 ? `${seenAgo} שנ׳` : `${Math.round(seenAgo / 60)} דק׳`}`}><Icon name="signal" /></span>}
            <Link className="ico-btn" href="/?manual=1" aria-label="סיים ידנית" data-tip={disc ? 'סיים ידנית עכשיו\nהזמנים שנמדדו נשמרים' : 'סיים ידנית, אם החיבור לא יציב'}><Icon name="edit" /></Link>
          </Head>

          {disc && (
            <div className="vx-lost">
              <Icon name="signal" />
              <div><b>החיבור אבד ב-<bdi>{z(t.disconnected_at)}Z</bdi></b><span>התחבר עם אותו CID ואות קריאה, והמעקב ימשיך. אחרת הטיסה תסומן קטועה ב-<bdi>{deadline ? z(new Date(deadline).toISOString()) : '—'}Z</bdi>.</span></div>
              {remain != null && <b className="clock" data-tip="הזמן שנותר לחזור"><bdi>{`${Math.floor(remain / 60000)}:${String(Math.floor((remain % 60000) / 1000)).padStart(2, '0')}`}</bdi></b>}
            </div>
          )}

          <Arc from={o.icao} to={d.icao} done={done} tone={disc ? 'warn' : ''} label={total == null ? undefined : flown != null && left != null ? `${nf(Math.round(flown))} / ${nf(Math.round(flown + left))} NM` : `${nf(Math.round(total))} NM`} />

          <ol className={`vx-ph${disc ? ' frozen' : ''}`}>
            {PHASES.map(([name, icon], i) => {
              const at = i === idx && disc ? z(t.disconnected_at) : times[i] ? z(times[i]) : i === 3 && etaOn ? `~${z(etaOn)}` : null;
              return <li key={name} className={i < idx ? 'done' : i === idx ? 'now' : undefined} aria-current={i === idx ? 'step' : undefined}><span className="b"><Icon name={icon} /></span><span className="nm">{name}</span><bdi className="muted">{at ?? '·'}</bdi></li>;
            })}
          </ol>

          <div className={`stats six boxed${disc ? ' stale' : ''}`}>
            <Stat icon="alt" name="גובה" tip={disc ? 'הגובה האחרון שנמדד' : 'גובה'} value={s ? (s.alt_ft >= 18000 ? `FL${Math.round(s.alt_ft / 100)}` : <>{nf(s.alt_ft)} <small>ft</small></>) : '—'} />
            <Stat icon="gauge" name="מהירות" tip="מהירות קרקע" value={<>{s ? s.gs_kt : '—'} <small>kt</small></>} />
            <Stat icon="compass" name="כיוון" value={s ? `${s.hdg}°` : '—'} />
            <Stat icon="squawk" name="סקווק" value={s?.squawk ?? '—'} />
            <Stat icon="clock" name="באוויר" tip="זמן באוויר" value={hm(t.off_at ? minsBetween(t.off_at, t.on_at ?? new Date(now).toISOString()) : null)} />
            <Stat icon="land" name="נחיתה" tip="שעת נחיתה צפויה" value={etaOn ? <>{z(etaOn)}<small>Z</small></> : '—'} />
          </div>
        </div>
      </section>

      {/* The cabin, from PUSHBACK on (sketch s14). While the link is lost nothing is known, so it is not shown. */}
      {!disc && Boolean(t.out_at || t.off_at) && cabinFits(ofp.aircraft.type, ofp.weights.pax) && (
        <Cabin ofp={ofp} outAt={t.out_at} offAt={t.off_at} onAt={t.on_at} inAt={t.in_at} air={t.air ?? null} destName={destName} />
      )}

      <div className="vx-two">
        <Panel icon="clock" name="זמנים" end={<span className="x" tabIndex={0} data-tip={`בלוק ${t.in_at ? '' : 'עד עכשיו '}· מתוכנן ${hm(minsBetween(ofp.sched.out, ofp.sched.in))}`}><Icon name="hour" /><bdi>{hm(t.out_at ? minsBetween(t.out_at, t.in_at ?? new Date(now).toISOString()) : null)}</bdi></span>}>
          <TimeLine sched={ofp.sched} times={{ out: t.out_at, off: t.off_at, on: t.on_at, in: t.in_at }} />
        </Panel>
        <DraftCostsPanel ofpId={ofp.id} initial={draft} />
      </div>
    </div>
  );
}
