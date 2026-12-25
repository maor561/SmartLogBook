import Link from 'next/link';
import type { LogFlight } from '@/lib/logbook-filter';
import {
  costTiles, FPM_LABELS, groundByAirport, inRange, kpis, landings, marginPerFlight, network, ops, previousRange, rangeOf, routes, scores, shift, trend, units,
  type Kpis, type PeriodKind,
} from '@/lib/analysis';
import { companyRating, milestoneCrossings, MILESTONES, nextMilestones, rankFor, RANKS, type MilestoneCat, type Pillar } from '@/lib/rating';
import { hm, nf, usd } from '@/lib/format';
import { Icon, type IconName } from '@/components/Icon';
import { AnalysisTables } from './AnalysisTables';
import { LINES, pct } from './lines';
import { HistToggle, Shell } from './Shell';

const PERIODS: [PeriodKind, string][] = [['m', 'חודש'], ['q', 'רבעון'], ['y', 'שנה'], ['all', 'הכל']];
const LINE = Object.fromEntries(LINES.map(([code, name, , , icon, short]) => [code, { name, icon, short }]));
const PILLAR_ICON: Record<Pillar['key'], IconName> = { safety: 'shield', punctuality: 'ontime', profit: 'coin', efficiency: 'seat', mood: 'smile' };
const MS_ICON: Record<MilestoneCat, IconName> = { block_hours: 'clock', flights: 'plane', pax: 'pax', distance: 'dist', profit: 'coin', airports: 'pin', soft_streak: 'soft' };

const k$ = (c: number) => { const v = c / 100, a = Math.abs(v); return a >= 1e6 ? `${v < 0 ? '−' : ''}$${(a / 1e6).toFixed(2)}M` : a >= 1000 ? `${v < 0 ? '−' : ''}$${(a / 1000).toFixed(a >= 99_950 ? 0 : 1)}K` : usd(c, false); };
const signed = (n: number) => `${n < 0 ? '−' : ''}${Math.abs(n)}`;
const compact = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e4 ? `${Math.round(v / 1e3)}K` : nf(Math.floor(v)));

// ▲/▼ and the size of the change; green when the change is good for this figure.
function Delta({ diff, text, goodUp = true }: { diff: number | null; text: string; goodUp?: boolean }) {
  if (diff == null) return <span className="dl muted">—</span>;
  if (Math.abs(diff) < 1e-9) return <span className="dl muted">=</span>;
  return (
    <span className={`dl ${(diff > 0) === goodUp ? 'pos' : 'neg'}`}>
      <svg viewBox="0 0 10 10" role="img" aria-label={diff > 0 ? 'עלייה' : 'ירידה'}><path d={diff > 0 ? 'M5 1 9.5 9h-9z' : 'M5 9 .5 1h9z'} /></svg>{text}
    </span>
  );
}

function Stat({ icon, name, value, delta, tip }: { icon: IconName; name: string; value: React.ReactNode; delta?: React.ReactNode; tip?: string }) {
  return (
    <div className="stat" tabIndex={0} data-tip={tip ?? name}>
      <span className="t"><Icon name={icon} /><span className="nm">{name}</span></span>
      <span className="v"><bdi className="ltr">{value}</bdi></span>
      {delta}
    </div>
  );
}

function Card({ icon, name, end, children }: { icon: IconName; name: string; end?: React.ReactNode; children: React.ReactNode }) {
  return <section className="panel an-card"><div className="card-h"><Icon name={icon} /><span className="nm">{name}</span>{end && <span className="end">{end}</span>}</div>{children}</section>;
}

// Oldest on the right, newest on the left, like every time axis on the site.
function Spark({ values, tone }: { values: number[]; tone?: 'go' }) {
  if (values.length < 2) return <svg className="spark" viewBox="0 0 160 34" aria-hidden="true" />;
  const hi = Math.max(...values), lo = Math.min(0, ...values), n = values.length;
  const x = (i: number) => 155 - (i * 150) / (n - 1), y = (v: number) => 4 + ((hi - v) / (hi - lo || 1)) * 26;
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return (
    <svg className={`spark ${tone ?? ''}`} viewBox="0 0 160 34" preserveAspectRatio="none" aria-hidden="true">
      <polygon points={`${pts} ${x(n - 1)},${y(lo)} ${x(0)},${y(lo)}`} /><polyline points={pts} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Tile({ icon, name, cents, share, diff, values, scale, tip, profit = false }: {
  icon: IconName; name: string; cents: number; share: number; diff: number | null; values: number[]; scale: number; tip: string; profit?: boolean;
}) {
  return (
    <div className={`tile${profit ? ' profit' : ''}`} tabIndex={0} data-tip={tip}>
      <div className="r"><span className="ic"><Icon name={icon} /><span className="nm">{name}</span></span><Delta diff={diff} text={diff == null ? '' : Math.abs(diff * 100).toFixed(1)} goodUp={profit} /></div>
      <div className="r"><span className="v"><bdi className="ltr">{k$(cents)}</bdi></span><span className="pc">{signed(Math.round(share * 100))}%</span></div>
      <Spark values={values} tone={profit ? 'go' : undefined} />
      <div className="an-meter"><div style={{ width: `${Math.min(100, Math.max(0, (share / scale) * 100))}%` }} /></div>
    </div>
  );
}

// Every landing as a dot over the runway; from 40 landings on, columns.
const DOTS_MAX = 40;
function Runway({ list, counts }: { list: LogFlight[]; counts: number[] }) {
  const all = list.filter((f) => f.fpm != null).map((f) => ({ f, a: Math.min(450, Math.abs(f.fpm!)) })).sort((p, q) => p.a - q.a);
  if (!all.length) return <div className="muted">—</div>;
  if (all.length > DOTS_MAX) {
    const top = Math.max(1, ...counts);
    return (
      <>
        <div className="fpm-hist">{counts.map((c, i) => <div key={FPM_LABELS[i]} className={i >= 4 ? 'hard' : i < 2 ? 'soft' : ''} style={{ height: `${(c / top) * 100}%` }}><span>{c}</span></div>)}</div>
        <div className="fpm-hist-l">{FPM_LABELS.map((l) => <span key={l}><bdi className="ltr">{l}</bdi></span>)}</div>
      </>
    );
  }
  const last: number[] = [];
  const dots = all.map((d) => { let r = 0; while (last[r] !== undefined && last[r] > d.a - 21) r++; last[r] = d.a; return { ...d, r }; });
  const rows = Math.max(5, last.length), base = rows * 19 + 18, x = (v: number) => 374 - (v / 450) * 348;
  return (
    <svg className="fig" viewBox={`0 0 400 ${base + 50}`} direction="ltr" role="img" aria-label="נחיתות לפי FPM">
      <rect className="z-soft" x={x(200)} y={base + 13} width={x(0) - x(200)} height="7" rx="3" />
      <rect className="z-mid" x={x(400)} y={base + 13} width={x(200) - x(400) - 2} height="7" rx="3" />
      <rect className="z-hard" x={x(450)} y={base + 13} width={x(400) - x(450) - 2} height="7" rx="3" />
      {dots.map(({ f, a, r }) => {
        const v = Math.abs(f.fpm!);
        return (
          <g key={f.id} tabIndex={0} data-tip={`${f.origin} → ${f.dest}\n${signed(-v)} FPM`}>
            <circle cx={x(a)} cy={base - r * 19} r="12" fill="transparent" /><circle className={v <= 200 ? 'd-soft' : v <= 400 ? 'd-mid' : 'd-hard'} cx={x(a)} cy={base - r * 19} r="7" />
          </g>
        );
      })}
      {[0, 200, 400].map((v) => <text key={v} className="ax" x={x(v)} y={base + 41} textAnchor="middle">{v}</text>)}
    </svg>
  );
}

// Profit per month (weeks inside a month): the column and its cap are dollars, the margin sits under the name.
function Buckets({ buckets }: { buckets: ReturnType<typeof trend> }) {
  const n = buckets.length, few = n <= 6, every = Math.ceil(n / 12), W = 360, base = 118;
  const hi = Math.max(1, ...buckets.map((b) => b.netCents)), lo = Math.min(0, ...buckets.map((b) => b.netCents)), k = 86 / (hi - lo), step = (W - 20) / Math.max(1, n), zero = base + lo * k, bw = Math.min(24, step * 0.62);
  return (
    <svg className="fig" viewBox={`0 0 ${W} 160`} direction="ltr" role="img" aria-label="רווח לפי תקופה">
      {buckets.map((b, i) => {
        const x = W - 10 - (i + 0.5) * step, h = Math.max(b.flights ? 3 : 0, Math.abs(b.netCents) * k), up = b.netCents >= 0, m = b.revCents > 0 ? b.netCents / b.revCents : null;
        return (
          <g key={b.from} tabIndex={0} data-tip={`${b.label}\n${b.flights ? `${usd(b.netCents, false)}${m != null ? ` · שוליים ${pct(m)}` : ''} · ${b.flights} טיסות` : 'אין טיסות'}`}>
            <rect x={x - step / 2} y="0" width={step} height="160" fill="transparent" />
            {h > 0 && <rect className={up ? 'b-up' : 'b-dn'} x={x - bw / 2} y={up ? zero - h : zero} width={bw} height={h} rx={Math.min(4, bw / 3)} />}
            {few && b.flights > 0 && <text className="cap" x={x} y={up ? zero - h - 8 : zero - 8} textAnchor="middle">{k$(b.netCents)}</text>}
            {i % every === 0 && <text className="ax" x={x} y={few ? 137 : 142} textAnchor="middle" fontSize={few ? 13 : 9.5}>{b.label}</text>}
            {few && m != null && <text className="ax" x={x} y="154" textAnchor="middle">{pct(m)}</text>}
          </g>
        );
      })}
      <line x1="10" x2={W - 10} y1={zero + 0.5} y2={zero + 0.5} stroke="var(--line)" />
    </svg>
  );
}

// The best four and the worst three; everything when there are seven or fewer.
function ends<T>(rows: T[]): { row: T; gap: boolean }[] {
  return rows.length <= 7 ? rows.map((row) => ({ row, gap: false })) : [...rows.slice(0, 4), ...rows.slice(-3)].map((row, i) => ({ row, gap: i === 4 }));
}

export type AnalysisData = {
  kind: PeriodKind; anchor: string; hist: boolean; from: string; to: string;
  flights: LogFlight[]; pnl: Record<string, number>; achieved: { cat: string; threshold: number; at: string; flightId: number | null }[];
};

// Pure render of the analysis screen (sketch s16 A, ADR-065): icons and trends; the exact tables sit behind
// a button and are always printed. Data comes from page.tsx (Neon) or from /dev-preview fixtures.
export function AnalysisView({ kind, anchor, hist, from, to, flights, pnl, achieved }: AnalysisData) {
  const range = rangeOf(kind, anchor, from, to), prev = previousRange(range);
  const pool = hist ? flights : flights.filter((f) => f.source !== 'historical');
  const list = pool.filter((f) => inRange(f, range)), prevList = prev ? pool.filter((f) => inRange(f, prev)) : null;

  const K = kpis(list), P: Kpis | null = prevList?.length ? kpis(prevList) : null;
  const U = units(list), O = ops(list), SC = scores(list), L = landings(list, flights), N = network(list, flights, range);
  const G = groundByAirport(list), R = routes(list).filter((r) => r.perHourCents != null);
  const rating = companyRating(flights), { totals, best } = milestoneCrossings(flights), rank = rankFor(totals.block_hours), next = nextMilestones(totals, best);
  const got = achieved.filter((m) => (!range.from || Date.parse(m.at) >= range.from.getTime()) && (!range.to || Date.parse(m.at) < range.to.getTime()));

  const rev = LINES.filter((l) => l[2] === 'rev').reduce((s, [c]) => s + (pnl[c] ?? 0), 0);
  const legacy = pnl.legacy_profit ?? 0, net = Object.values(pnl).reduce((s, v) => s + v, 0), own = net - legacy, cost = rev - own;
  const tiles = costTiles(pnl, list, prevList), scale = Math.max(0.01, tiles[0]?.share ?? 0, rev > 0 ? own / rev : 0);
  const q = (o: Record<string, string>) => `/analysis?${new URLSearchParams({ p: kind, d: anchor, ...(hist ? { hist: '1' } : {}), ...o })}`;
  const prevAnchor = shift(range, -1), nextAnchor = shift(range, 1);

  const vs = (name: string) => (P && prev ? `${name} · מול ${prev.label}` : name);
  const d = (now: number | null, before: number | null | undefined, text: (x: number) => string, goodUp = true) => {
    const diff = now == null || before == null ? null : now - before;
    return <Delta diff={diff} text={diff == null ? '' : text(Math.abs(diff))} goodUp={goodUp} />;
  };
  const points = (x: number) => (x * 100).toFixed(0);

  // profits and losses share one scale, so the zero line sits where the largest loss needs it
  const perHour = ends(R), topHour = Math.max(1, ...perHour.map(({ row }) => row.perHourCents!)), lowHour = Math.max(0, ...perHour.map(({ row }) => -row.perHourCents!));
  const axis = (lowHour / (topHour + lowHour)) * 100;
  const groundTop = G[0]?.groundAvgCents ?? 0, handled = G.reduce((s, g) => s + g.n, 0), groundAvg = handled ? G.reduce((s, g) => s + g.groundAvgCents * g.n, 0) / handled : 0;
  const stripes = RANKS.findIndex(([, name]) => name === rank.name) + 1;

  const toolbar = (
    <>
      <div className="seg" role="group" aria-label="תקופה">
        {PERIODS.map(([p, label]) => <Link key={p} href={q({ p })} aria-pressed={kind === p} className="seg-a">{label}</Link>)}
      </div>
      <div className="an-nav">
        {prevAnchor && <Link className="btn btn-sm" href={q({ d: prevAnchor })} aria-label="התקופה הקודמת">→</Link>}
        <b>{range.label}</b>
        {nextAnchor && <Link className="btn btn-sm" href={q({ d: nextAnchor })} aria-label="התקופה הבאה">←</Link>}
      </div>
      <HistToggle checked={hist} on={q({ hist: '1' })} off={`/analysis?${new URLSearchParams({ p: kind, d: anchor })}`} />
    </>
  );

  return (
    <Shell toolbar={toolbar} tables={list.length ? <AnalysisTables list={list} flights={flights} range={range} pnl={pnl} /> : null}>
      <div className="print-title">SmartLogBook · דוח {range.label}{hist ? ' · כולל טיסות היסטוריות' : ''}</div>

      {list.length === 0 ? (
        <section className="panel"><div className="an-empty"><Icon name="plane" /><span>אין טיסות בתקופה הזו{hist ? '' : ' (טיסות היסטוריות מוסתרות)'}</span></div></section>
      ) : (
        <>
          <section className="panel stats">
            <Stat icon="plane" name="טיסות" tip={vs('טיסות')} value={K.flights} delta={d(K.flights, P?.flights, String)} />
            <Stat icon="clock" name="שעות" tip={vs('שעות בלוק')} value={hm(K.blockMin)} delta={d(K.blockMin, P?.blockMin, hm)} />
            <Stat icon="coin" name="רווח" tip={vs('רווח נקי')} value={k$(K.netCents)} delta={d(K.netCents, P?.netCents, k$)} />
            <Stat icon="pct" name="שוליים" tip={vs('שולי רווח')} value={pct(K.margin)} delta={d(K.margin, P?.margin, points)} />
            <Stat icon="pax" name="נוסעים" tip={vs('נוסעים')} value={nf(K.pax)} delta={d(K.pax, P?.pax, nf)} />
            <Stat icon="seat" name="תפוסה" tip={vs('תפוסה')} value={pct(K.lf)} delta={d(K.lf, P?.lf, points)} />
            <Stat icon="ontime" name="בזמן" tip={vs('יציאות בזמן, עד 15 דק׳')} value={pct(K.otp)} delta={d(K.otp, P?.otp, points)} />
            <Stat icon="land" name="FPM" tip={vs('FPM ממוצע')} value={K.avgFpm == null ? '—' : Math.round(K.avgFpm)} delta={d(K.avgFpm == null ? null : Math.round(K.avgFpm), P?.avgFpm == null ? null : Math.round(P.avgFpm), String, false)} />
          </section>

          <section className="panel an-card">
            <div className="an-sum">
              {rev > 0 && (
                <>
                  <div className="c" tabIndex={0} data-tip={`כרטיסים ${usd(pnl.tickets ?? 0, false)}\nמטען ${usd(pnl.cargo ?? 0, false)}`}><Icon name="ticket" /><span className="big"><bdi className="ltr">{k$(rev)}</bdi></span><span className="nm">הכנסות</span></div>
                  <span className="op">−</span>
                  <div className="c" tabIndex={0} data-tip={`הוצאות ${usd(cost, false)}`}><Icon name="plane" /><span className="big"><bdi className="ltr">{k$(cost)}</bdi></span><span className="nm">הוצאות</span></div>
                </>
              )}
              {legacy !== 0 && <>{rev > 0 && <span className="op">+</span>}<div className="c" tabIndex={0} data-tip={`רווח מהמערכת הישנה ${usd(legacy, false)}`}><Icon name="history" /><span className="big"><bdi className="ltr">{k$(legacy)}</bdi></span><span className="nm">היסטוריות</span></div></>}
              <span className="op">=</span>
              <div className={`c ${net < 0 ? 'neg' : 'pos'}`} tabIndex={0} data-tip={`רווח נקי ${usd(net, false)}`}><Icon name="coin" /><span className="big"><bdi className="ltr">{k$(net)}</bdi></span><span className="nm">רווח</span></div>
            </div>
            {tiles.length > 0 && (
              <div className="tiles">
                {tiles.map((t) => {
                  const l = LINE[t.code] ?? { name: t.code, icon: 'coin' as const, short: t.code };
                  return <Tile key={t.code} icon={l.icon} name={l.short} cents={t.cents} share={t.share} diff={t.prevShare == null ? null : t.share - t.prevShare} values={t.perFlight} scale={scale}
                    tip={`${l.name} · ${usd(t.cents, false)}\n${pct(t.share, 1)} מההכנסות${t.prevShare != null && prev ? ` · ${prev.label}: ${pct(t.prevShare, 1)}` : ''}`} />;
                })}
                <Tile profit icon="coin" name="רווח" cents={own} share={own / rev} diff={K.margin == null || P?.margin == null ? null : K.margin - P.margin} values={marginPerFlight(list)} scale={scale} tip={`רווח · ${usd(own, false)}\nהקו: שולי הרווח בכל טיסה`} />
              </div>
            )}
          </section>

          <div className="cards">
            <Card icon="trend" name={range.kind === 'm' ? 'שבועות' : 'חודשים'}><Buckets buckets={trend(list, range)} /></Card>
            <Card icon="land" name="נחיתות" end={L.best && <span className="pos best" tabIndex={0} data-tip={`הנחיתה הרכה ביותר · רצף רכות: ${L.softStreak} · קשות: ${L.hard}`}><Icon name="star" /><bdi className="ltr">{signed(L.best.fpm)}</bdi></span>}><Runway list={list} counts={L.counts} /></Card>
            <Card icon="star" name="דירוג" end={rating && <b className="score" tabIndex={0} data-tip={`ציון כולל, ${rating.flights} הטיסות האחרונות\nמוניטין במחיר: ${rating.overall >= 3 ? '+' : '−'}${Math.abs(((rating.overall - 3) / 2) * 5).toFixed(1)}%`}>{rating.overall.toFixed(1)}</b>}>
              {rating ? (
                <div className="irows">
                  {rating.pillars.map((p) => (
                    <div key={p.key} className="irow" tabIndex={0} data-tip={`${p.name} · ${p.why}`}>
                      <Icon name={PILLAR_ICON[p.key]} /><span className="nm">{p.name}</span>
                      <span className="pips">{[0, 1, 2, 3, 4].map((i) => <i key={i}><b style={{ width: `${Math.min(1, Math.max(0, p.score - i)) * 100}%` }} /></i>)}</span>
                      <span className="n">{p.score.toFixed(1)}</span>
                    </div>
                  ))}
                </div>
              ) : <div className="muted">בבנייה: צריך 5 טיסות</div>}
            </Card>

            <Card icon="nav" name="רווח לשעה">
              <div className="irows">
                {perHour.map(({ row: r, gap }) => {
                  const v = r.perHourCents!, w = (Math.abs(v) / (topHour + lowHour)) * 100;
                  return (
                    <div key={`${r.o}${r.d}`} className={`irow leg${gap ? ' gap' : ''}`} tabIndex={0} data-tip={`${r.o} → ${r.d} · ${r.n} טיסות\nתפוסה ${pct(r.lf)} · שוליים ${pct(r.margin)}`}>
                      <bdi className="ltr rt">{r.o} → {r.d}</bdi>
                      <span className="dbar">{axis > 0 && <s style={{ insetInlineStart: `${axis}%` }} />}<i className={v < 0 ? 'neg-bg' : 'pos-bg'} style={{ width: `${w}%`, insetInlineStart: `${v < 0 ? axis - w : axis}%` }} /></span>
                      <span className="n">{k$(v)}</span>
                    </div>
                  );
                })}
              </div>
            </Card>
            <Card icon="ground" name="עלות קרקע" end={groundAvg > 0 && <span className="muted" tabIndex={0} data-tip="ממוצע לטיפול">⌀ <bdi className="ltr">{k$(groundAvg)}</bdi></span>}>
              {G.length ? (
                <div className="irows">
                  {ends(G).map(({ row: g, gap }) => (
                    <div key={g.icao} className={`irow port${gap ? ' gap' : ''}`} tabIndex={0} data-tip={`${g.icao} · ${usd(Math.round(g.groundAvgCents), false)}\n${g.vsAvg >= 0 ? '+' : '−'}${Math.abs(g.vsAvg * 100).toFixed(0)}% מהממוצע · ${g.n} טיפולים`}>
                      <bdi className="ltr rt">{g.icao}</bdi>
                      <span className="avg"><span className="trk"><i style={{ width: `${groundTop ? (g.groundAvgCents / groundTop) * 100 : 0}%` }} /></span><s style={{ insetInlineStart: `${groundTop ? (groundAvg / groundTop) * 100 : 0}%` }} /></span>
                      <span className="n">{k$(g.groundAvgCents)}</span>
                    </div>
                  ))}
                </div>
              ) : <div className="muted">—</div>}
            </Card>
            <Card icon="trophy" name="אבני דרך" end={(
              <span className="an-rank" tabIndex={0} data-tip={rank.next ? `${rank.name}\nעוד ${hm(rank.next.left * 60)} שעות ל${rank.next.name}` : rank.name}>
                <span className="nm">{rank.name}</span><span className="epa">{RANKS.map((r, i) => <i key={r[1]} className={RANKS.length - i <= stripes ? 'on' : ''} />)}</span>
              </span>
            )}>
              <div className="irows">
                {next.map((m) => {
                  const hit = got.some((g) => g.cat === m.cat);
                  return (
                    <div key={m.cat} className="irow" tabIndex={0} data-tip={`${m.name} · ${nf(Math.floor(m.current))}${m.next ? ` מתוך ${nf(m.next)}` : ' · הכל הושג'}${got.filter((g) => g.cat === m.cat).map((g) => `\n✓ ${nf(g.threshold)} · ${g.at.slice(8, 10)}.${g.at.slice(5, 7)}`).join('')}`}>
                      <Icon name={MS_ICON[m.cat]} /><span className="nm">{MILESTONES.find((x) => x.cat === m.cat)?.name}{hit && <span className="pos"> ✓</span>}</span>
                      <span className="trk"><i style={{ width: `${m.next ? Math.min(100, (m.current / m.next) * 100) : 100}%` }} /></span>
                      <span className="n">{m.next ? compact(m.next) : '✓'}</span>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          <section className="panel stats small-stats">
            <Stat icon="smile" name="ציון טיסה" tip={`ציון טיסה ממוצע · ${SC.n} טיסות`} value={SC.avg == null ? '—' : SC.avg.toFixed(1)} delta={<Spark values={SC.last.map((x) => x.total)} />} />
            <Stat icon="ontime" name="איחורים" tip={`יציאות באיחור של יותר מ-15 דק׳\nמוקדמות: ${O.early}`} value={O.late} />
            <Stat icon="clock" name="מול תכנון" tip="בלוק בפועל מול המתוכנן, ממוצע בדקות" value={O.blockVsPlanMin == null ? '—' : `${O.blockVsPlanMin > 0 ? '+' : ''}${signed(Math.round(O.blockVsPlanMin))}′`} />
            <Stat icon="pin" name="שדות חדשים" tip={`שדות חדשים בתקופה\nשדות שונים: ${N.airports}`} value={N.newAirports ?? '—'} />
            <Stat icon="hop" name="הקפצות" tip={`הקפצות צוות · ${usd(N.positioning.cents, false)}\nהסטות: ${N.diversions.n}`} value={N.positioning.n} />
            <Stat icon="seat" name="מושב־מייל" tip="הכנסה / עלות למושב־מייל (RASM / CASM)" value={U.rasmCents == null || U.casmCents == null ? '—' : `${U.rasmCents.toFixed(0)} / ${U.casmCents.toFixed(0)}¢`} />
            <Stat icon="coin" name="לטיסה" tip="רווח ממוצע לטיסה" value={U.perFlightCents == null ? '—' : k$(U.perFlightCents)} />
          </section>
        </>
      )}
    </Shell>
  );
}
