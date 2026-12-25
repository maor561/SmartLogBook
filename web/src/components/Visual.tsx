// The site's visual pieces (sketch s17, ADR-066), shared by the logbook, the flight screen and the fleet.
// Pure: no state, no hooks. Everything explains itself in one word and in a data-tip (Tips.tsx).
import type { Times } from '@/lib/flight-input';
import { TIME_LABEL } from '@/lib/flight-input';
import { SCORE_RANGE, scoreTone, scoreVerdict, type FlightScore, type ScorePart } from '@/lib/flight-score';
import { MOOD_RANGE, type Mood } from '@/lib/cabin/mood';
import { minsBetween, nf, usd, z } from '@/lib/format';
import { Icon, type IconName } from './Icon';
import { lineOf } from './lines';

export const minus = (n: number | string) => String(n).replace('-', '−');
export const plus = (n: number) => `${n > 0 ? '+' : ''}${minus(n)}`;

export function Pill({ icon, tone = '', tip, children }: { icon: IconName; tone?: '' | 'go' | 'warn' | 'bad' | 'plan'; tip?: string; children: React.ReactNode }) {
  return <span className={`vx-pill ${tone}`} tabIndex={tip ? 0 : undefined} data-tip={tip}><Icon name={icon} /><span>{children}</span></span>;
}

export function Route({ from, to, planned, big = false }: { from: string; to: string; planned?: string | null; big?: boolean }) {
  return <span className={`vx-rt${big ? ' big' : ''}`}>{from} → {to}{planned && planned !== to && <s>{planned}</s>}</span>;
}

export function Stat({ icon, name, value, tip }: { icon: IconName; name: string; value: React.ReactNode; tip?: string }) {
  return (
    <div className="stat" tabIndex={0} data-tip={tip ?? name}>
      <span className="t"><Icon name={icon} /><span className="nm">{name}</span></span>
      <span className="v"><bdi className="ltr">{value}</bdi></span>
    </div>
  );
}

export function Panel({ icon, name, end, tone = '', children }: { icon: IconName; name: string; end?: React.ReactNode; tone?: string; children: React.ReactNode }) {
  return <section className={`panel an-card ${tone}`}><div className="card-h"><Icon name={icon} /><span className="nm">{name}</span>{end && <span className="end">{end}</span>}</div>{children}</section>;
}

// ---------- landings

export const fpmTone = (fpm: number): 'go' | 'mk' | 'bd' => { const a = Math.abs(fpm); return a <= 200 ? 'go' : a <= 400 ? 'mk' : 'bd'; };
export function FpmDot({ fpm }: { fpm: number | null }) {
  if (fpm == null) return <span className="muted">·</span>;
  return <span className="vx-fpm"><i className={fpmTone(fpm)} /><bdi className="ltr">{Math.abs(fpm)}</bdi></span>;
}
// Soft on the right, hard on the left; the mark is this landing.
export function FpmScale({ fpm }: { fpm: number | null }) {
  const x = (v: number) => 100 - (Math.min(450, v) / 450) * 100;
  return (
    <div className="vx-scale" role="img" aria-label={fpm == null ? 'עוד אין FPM' : `נחיתה של ${Math.abs(fpm)} FPM`}>
      <i className="go" style={{ left: `${x(200)}%`, right: 0 }} /><i className="mk" style={{ left: `${x(400)}%`, right: `${100 - x(200)}%` }} /><i className="bd" style={{ left: 0, right: `${100 - x(400)}%` }} />
      {fpm != null && <b className={fpmTone(fpm)} style={{ left: `${x(Math.abs(fpm))}%` }} />}
    </div>
  );
}

// ---------- the four block times

const KEYS = ['out', 'off', 'on', 'in'] as const;
const TIME_ICON: Record<(typeof KEYS)[number], IconName> = { out: 'gate2', off: 'takeoff', on: 'land', in: 'gate' };
// `source`: 'vvmm' as stored (v = VATSIM, m = typed in). `edit` puts an input where a time is missing.
export function TimeLine({ sched, times, source, edit }: {
  sched: Times; times: Times; source?: string | null; edit?: (k: (typeof KEYS)[number]) => React.ReactNode;
}) {
  return (
    <div className="vx-tl">
      {KEYS.map((k, i) => {
        const at = times[k], manual = source?.[i] === 'm', diff = at && sched[k] ? minsBetween(sched[k], at) : null, field = edit?.(k);
        return (
          <div key={k} className={at ? 'ok' : undefined} tabIndex={field ? undefined : 0}
            data-tip={`${TIME_LABEL[k]}\nמתוכנן ${z(sched[k])} · בפועל ${z(at)}${at && source ? `\n${manual ? 'הוזן ידנית' : 'נמדד ב-VATSIM'}` : ''}`}>
            <span className="b"><Icon name={TIME_ICON[k]} /></span>
            {field ?? <b className={manual ? 'man' : undefined}><bdi>{at ? z(at) : '·'}</bdi></b>}
            <span className="muted ltr">{z(sched[k])}</span>
            <span className={`dl ${diff != null && diff > 15 ? 'neg' : 'muted'}`}>{diff == null ? '·' : `${plus(diff)}′`}</span>
          </div>
        );
      })}
    </div>
  );
}

// ---------- flight score: one ring per part, the rules in the tip (ADR-058, 061)

const moodTip = (m: Mood) => {
  const i = m.input, R = MOOD_RANGE, p = (v: number | null) => (v == null ? '—' : v.toFixed(1));
  return [
    `המתנה על הקרקע ${p(m.parts.ground)}${i.groundMin != null ? ` · ${i.groundMin} דק׳ (מלא עד ${R.ground.good})` : ''}`,
    `שירות ${p(m.parts.service)}${i.servedShare != null ? ` · ${Math.round(i.servedShare * 100)}% מהנוסעים` : ' · לא תוכנן'}`,
    `נוחות ${p(m.parts.comfort)}${i.climbFpm != null || i.descentFpm != null ? ` · טיפוס ${nf(i.climbFpm)} · הנמכה ${nf(i.descentFpm)}` : ''}`,
  ].join('\n');
};
export function Score({ score }: { score: FlightScore }) {
  const { input: i, parts, weights } = score, R = SCORE_RANGE, C = 2 * Math.PI * 20;
  const rows: { k: ScorePart; icon: IconName; name: string; tip: string }[] = [
    { k: 'dep', icon: 'ontime', name: 'יציאה', tip: i.depLateMin == null ? 'אין זמן יציאה' : `PUSHBACK ${plus(i.depLateMin)}′ מהתכנון\nמלא עד ${R.dep.good} דק׳ · אפס מ-${R.dep.bad}` },
    { k: 'dur', icon: 'clock', name: 'משך', tip: i.durOverMin == null ? 'אין זמני בלוק מלאים' : `בלוק ${plus(i.durOverMin)}′ מהתכנון\nמלא עד ${R.dur.good} דק׳ · אפס מ-${R.dur.bad}` },
    { k: 'land', icon: 'land', name: 'נחיתה', tip: i.fpm == null ? 'עוד אין FPM' : `−${i.fpm} FPM\nמלא עד ${R.land.good} · אפס מ-${R.land.bad}` },
    ...(score.mood ? [{ k: 'mood' as const, icon: 'smile' as const, name: 'נוסעים', tip: moodTip(score.mood) }] : []),
  ];
  return (
    <div className="vx-score">
      <div className="tot" tabIndex={0} data-tip={`${scoreVerdict(score.total)} · ${score.total.toFixed(1)} מתוך 5${score.partial ? '\nחלקי: רכיב בלי נתון לא נספר' : ''}`}>
        <b className={toneClass(score.total)}>{score.total.toFixed(1)}</b><span className="nm">{score.partial ? 'חלקי' : 'ציון'}</span>
      </div>
      <div className="dials">
        {rows.map(({ k, icon, name, tip }) => {
          const v = parts[k];
          return (
            <div key={k} tabIndex={0} data-tip={`${name} · ${Math.round(weights[k] * 100)}% מהציון\n${tip}`}>
              <span className="dial">
                <svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="20" />{v != null && v > 0 && <circle className={`f ${scoreTone(v) || 'high'}`} cx="26" cy="26" r="20" strokeDasharray={`${(v / 5) * C} ${C}`} transform="rotate(-90 26 26)" />}</svg>
                <Icon name={icon} />
              </span>
              <b>{v == null ? '—' : v.toFixed(1)}</b><span className="nm">{name}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
export const toneClass = (v: number) => ({ '': 'pos', mid: 'wrn', low: 'neg' })[scoreTone(v)];

// ---------- the ledger of one flight

export type MoneyLine = { code: string; cents: number; source: string; tip?: string; mark?: boolean };
const SOURCE: Record<string, string> = { manual: 'הוזן ידנית', auto: 'חושב אוטומטית', simbrief: 'מ-SimBrief', legacy: 'מהמערכת הישנה' };
export function Money({ lines, note }: { lines: MoneyLine[]; note?: React.ReactNode }) {
  const top = Math.max(1, ...lines.map((l) => Math.abs(l.cents))), rev = lines.filter((l) => l.cents > 0 && l.code !== 'legacy_profit').reduce((s, l) => s + l.cents, 0), net = lines.reduce((s, l) => s + l.cents, 0);
  return (
    <>
      <div className="irows">
        {[...lines].sort((a, b) => Number(b.cents > 0) - Number(a.cents > 0)).map((l, i) => {
          const m = lineOf(l.code);
          return (
            <div key={`${l.code}${i}`} className={`irow vx-mo${l.mark ? ' mark' : ''}`} tabIndex={0} data-tip={[`${m.name} · ${usd(l.cents)}`, l.tip, SOURCE[l.source] ?? l.source].filter(Boolean).join('\n')}>
              <Icon name={m.icon} /><span className="nm">{m.short}</span>
              <span className="trk"><i className={l.cents > 0 ? 'pos-bg' : undefined} style={{ width: `${(Math.abs(l.cents) / top) * 100}%` }} /></span>
              <span className={`n ${l.cents > 0 ? 'pos' : ''}`}>{usd(l.cents, false)}</span>
              <span className="s">{l.source === 'manual' && <Icon name="edit" />}</span>
            </div>
          );
        })}
        {note}
      </div>
      <div className={`vx-net ${net < 0 ? 'neg' : 'pos'}`}>
        <Icon name="coin" /><span className="nm">{net < 0 ? 'הפסד' : 'רווח'}</span>
        <b><bdi className="ltr">{usd(net, false)}</bdi></b>{rev > 0 && <bdi className="ltr muted">{minus(Math.round((net / rev) * 100))}%</bdi>}
      </div>
    </>
  );
}

// ---------- round steps with a state

export type Step = { icon: IconName; name: React.ReactNode; state: 'ok' | 'wait' | 'warn' | 'bad'; tip: string };
export function Steps({ steps }: { steps: Step[] }) {
  return (
    <div className="vx-steps">
      {steps.map((s) => (
        <div key={s.icon} className={s.state} tabIndex={0} data-tip={s.tip}>
          <span className="b"><Icon name={s.icon} /><em><Icon name={s.state === 'ok' ? 'ok' : s.state === 'wait' ? 'dots' : 'warnx'} /></em></span><span className="nm">{s.name}</span>
        </div>
      ))}
    </div>
  );
}

// ---------- the route as an arc, origin on the right; the aircraft at `done` (0–1)

export function Arc({ from, to, done, tone = '', label, sub }: { from: string; to: string; done: number; tone?: '' | 'warn'; label?: string; sub?: string }) {
  const W = 1100, H = 172, x0 = W - 70, x1 = 70, y = H - 52, cy = -H * 0.34, k = Math.min(1, Math.max(0, done));
  const at = (t: number): [number, number] => [(1 - t) ** 2 * x0 + 2 * (1 - t) * t * (W / 2) + t * t * x1, (1 - t) ** 2 * y + 2 * (1 - t) * t * cy + t * t * y];
  const line = (b: number) => Array.from({ length: 41 }, (_, i) => at((b * i) / 40).map((v) => v.toFixed(1)).join(',')).join(' ');
  const [px, py] = at(k), [ax, ay] = at(Math.max(0, k - 0.005)), [bx, by] = at(Math.min(1, k + 0.005)), angle = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
  return (
    <svg className={`vx-arc ${tone}`} viewBox={`0 0 ${W} ${H}`} direction="ltr" role="img" aria-label={`${from} → ${to}${done > 0 ? `, ${Math.round(k * 100)}% מהדרך` : ''}`}>
      <polyline className="way" points={line(1)} />{k > 0 && <polyline className="flown" points={line(k)} />}
      <circle className="ap on" cx={x0} cy={y} r="7" /><circle className={`ap${k >= 1 ? ' on' : ''}`} cx={x1} cy={y} r="7" />
      <g transform={`translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${angle.toFixed(1)})`}><circle className="halo" r="21" /><path className="ac" d="M17 0c0-2-4-3-8-3H4L-5-14h-4l4 11h-6l-4-5h-3l2 8-2 8h3l4-5h6l-4 11h4L4 3h5c4 0 8-1 8-3Z" /></g>
      <text className="icao" x={x0} y={H - 4} textAnchor="middle">{from}</text><text className="icao" x={x1} y={H - 4} textAnchor="middle">{to}</text>
      {label && <text className="mid" x={W / 2} y={H - 34} textAnchor="middle">{label}</text>}{sub && <text className="mid" x={W / 2} y={H - 8} textAnchor="middle">{sub}</text>}
    </svg>
  );
}

// ---------- a ring that fills up toward a limit

export function Ring({ share, icon, value, name, tip, tone = '' }: { share: number; icon: IconName; value: string; name: string; tip: string; tone?: '' | 'warn' }) {
  const C = 2 * Math.PI * 52;
  return (
    <div className={`vx-ring ${tone}`} tabIndex={0} data-tip={tip}>
      <svg viewBox="0 0 130 130" aria-hidden="true"><circle cx="65" cy="65" r="52" />{share > 0 && <circle className="f" cx="65" cy="65" r="52" strokeDasharray={`${Math.min(1, share) * C} ${C}`} transform="rotate(-90 65 65)" />}</svg>
      <div><Icon name={icon} /><b>{value}</b><span className="nm">{name}</span></div>
    </div>
  );
}

// ---------- fuel: what is left (solid) and what was burned (hatched), against `top` kg

export function Tank({ left, burned = 0, top, small = false }: { left: number; burned?: number; top: number; small?: boolean }) {
  const h = (v: number) => `${top > 0 ? Math.min(100, (v / top) * 100) : 0}%`;
  return <div className={`vx-tank${small ? ' small' : ''}`} role="img" aria-label={`במכלים ${nf(Math.round(left))} ק״ג${burned ? `, נשרפו ${nf(Math.round(burned))}` : ''}`}><i style={{ height: h(left) }} />{burned > 0 && <u style={{ height: h(burned) }} />}</div>;
}
