// Server-renderable pieces of the flight screen shared by several states.
import Link from 'next/link';
import type { Base, RecentFlight } from '@/lib/flight-view';
import type { OfpSummary } from '@/lib/ofp';
import { ddmm, hm, kusd, nf, usd } from '@/lib/format';
import { Icon, type IconName } from '@/components/Icon';
import { FpmDot, Panel, Pill, Route, toneClass } from '@/components/Visual';

// Flight / terminal tabs: from a plan until PUSHBACK (ADR-053).
export function FlightTabs({ active }: { active: 'flight' | 'terminal' }) {
  return (
    <nav className="subtabs" aria-label="תצוגה">
      <Link href="/" aria-current={active === 'flight' ? 'page' : undefined}><Icon name="plane" />טיסה</Link>
      <Link href="/?tab=terminal" aria-current={active === 'terminal' ? 'page' : undefined}><Icon name="pax" />טרמינל</Link>
    </nav>
  );
}

export type Tag = { icon: IconName; tone: '' | 'go' | 'warn' | 'bad' | 'plan'; text: string; tip?: string };
export function Head({ ofp, tag, children, route = false, actual = null }: {
  ofp: OfpSummary; tag: Tag; children?: React.ReactNode; route?: boolean; actual?: { icao: string } | null;
}) {
  return (
    <div className="vx-head">
      <Pill icon={tag.icon} tone={tag.tone} tip={tag.tip}>{tag.text}</Pill>
      {ofp.callsign && <b className="ltr">{ofp.callsign}</b>}
      {route && <Route big from={ofp.origin.icao} to={actual?.icao ?? ofp.dest.icao} planned={ofp.dest.icao} />}
      <span className="muted ltr">{[ofp.aircraft.type, ofp.aircraft.reg].filter(Boolean).join(' · ')}</span>
      {children && <span className="end">{children}</span>}
    </div>
  );
}

const SOURCE: Partial<Record<string, [IconName, string]>> = { manual: ['edit', 'ידנית'], partial: ['half', 'חלקית'], historical: ['history', 'היסטורית'] };
export function Recent({ rows }: { rows: RecentFlight[] }) {
  return (
    <Panel icon="book" name="אחרונות" end={<Link className="link" href="/logbook" aria-label="כל הלוגבוק" data-tip="כל הלוגבוק"><Icon name="chev" /></Link>}>
      {rows.length ? (
        <div className="vx-recent">
          {rows.map((f) => {
            const src = SOURCE[f.source];
            return (
              <div key={f.id}>
                <span className="muted">{ddmm(f.date)}</span><Route from={f.origin} to={f.dest} />
                <span className="x"><Icon name="clock" /><bdi>{hm(f.blockMin)}</bdi></span><FpmDot fpm={f.fpm} />
                {f.score != null && <b className={toneClass(f.score)} data-tip="ציון הטיסה">{f.score.toFixed(1)}</b>}
                {src && <span className="wrn" data-tip={src[1]} role="img" aria-label={src[1]}><Icon name={src[0]} /></span>}
                {f.diverted && <span className="wrn" data-tip="הסטה" role="img" aria-label="הסטה"><Icon name="divert" /></span>}
                <b className={`m ${f.profitCents >= 0 ? 'pos' : 'neg'}`}><bdi className="ltr">{kusd(f.profitCents)}</bdi></b>
              </div>
            );
          })}
        </div>
      ) : <div className="vx-note"><Icon name="book" /><span>הטיסה הראשונה שתיסגר תופיע כאן</span></div>}
    </Panel>
  );
}

export function MonthAside({ base }: { base: Base }) {
  const m = base.month;
  return (
    <Panel icon="trend" name={m.label}>
      <div className="vx-left">
        <b className={m.profitCents >= 0 ? 'pos' : 'neg'} tabIndex={0} data-tip={`רווח נקי ${usd(m.profitCents, false)}${m.flights ? `\n${usd(Math.round(m.profitCents / m.flights), false)} לטיסה` : ''}`}><bdi className="ltr">{kusd(m.profitCents)}</bdi></b>
        <span className="x" tabIndex={0} data-tip="טיסות החודש"><Icon name="plane" />{m.flights}</span><span className="x" tabIndex={0} data-tip="שעות בלוק החודש"><Icon name="clock" /><bdi>{hm(m.blockMin)}</bdi></span>
      </div>
    </Panel>
  );
}

const MS: Record<string, IconName> = { 'שעות בלוק': 'clock', 'טיסות': 'plane', 'נוסעים': 'pax', 'מרחק': 'dist', 'רווח מצטבר': 'coin', 'שדות שונים': 'pin', 'רצף נחיתות רכות': 'soft' };
export function MilestoneAside({ base }: { base: Base }) {
  const m = base.nextMilestone;
  if (!m) return null;
  const fmt = (v: number) => (m.unit === '$' ? kusd(v * 100) : nf(Math.floor(v)));
  return (
    <Panel icon="trophy" name="אבן דרך" end={<Link className="link" href="/analysis?p=all" aria-label="כל אבני הדרך" data-tip="כל אבני הדרך"><Icon name="chev" /></Link>}>
      <div className="irow vx-ms" tabIndex={0} data-tip={`${m.name} · ${fmt(m.current)} מתוך ${fmt(m.next)}\nעוד ${fmt(m.next - m.current)}`}>
        <Icon name={MS[m.name] ?? 'trophy'} /><span className="trk"><i style={{ width: `${Math.min(100, (m.current / m.next) * 100)}%` }} /></span><span className="n">{fmt(m.current)}/{fmt(m.next)}</span>
      </div>
    </Panel>
  );
}
