import type { FleetAircraft, FleetEvent } from '@/lib/fleet';
import { CHECK_LABEL, GROUND_DAYS, TIER_LABEL, untilDue, type NextCheck } from '@/lib/maintenance';
import { ddmm, kusd, nf, usd } from '@/lib/format';
import { PayRepairButton } from '@/components/PayRepair';
import { Icon, type IconName } from '@/components/Icon';
import { fpmTone, minus, Panel, Pill, Ring, Route, Stat, Tank } from '@/components/Visual';

// Fleet (sketch s17, ADR-066; data of ADR-060): one block per registration flown in the new system.

const CHECK_ICON: Record<NextCheck['kind'], IconName> = { light: 'mx', medium: 'check' };
const CHECK_SHORT: Record<NextCheck['kind'], string> = { light: 'לטיפול קל', medium: 'לטיפול בינוני' };
const STATE: Record<FleetEvent['state'], ['go' | 'bad' | 'warn', IconName, string, string]> = {
  closing: ['go', 'ok', 'שולם', 'שולם בסגירת הטיסה'], open: ['bad', 'hour', 'ממתין', 'ממתין לתשלום'],
  manual: ['go', 'ok', 'שולם', 'שולם ידנית'], auto: ['warn', 'ok', 'אוטומטי', `נרשם אוטומטית אחרי ${GROUND_DAYS} ימים`],
};

// Every landing hangs from the top by its FPM; the dashed line is the hard-landing limit. Oldest on the right.
function Landings({ list, limit = 400 }: { list: FleetAircraft['landings']; limit?: number }) {
  if (!list.length) return <div className="muted">—</div>;
  const W = 900, H = 84, y = (v: number) => 12 + (Math.min(480, v) / 480) * 60, x = (i: number) => (list.length === 1 ? W / 2 : W - 22 - (i * (W - 44)) / (list.length - 1));
  return (
    <svg className="fig" viewBox={`0 0 ${W} ${H}`} direction="ltr" role="img" aria-label="הנחיתות של המטוס">
      <line className="vx-limit" x1="10" x2={W - 10} y1={y(limit)} y2={y(limit)} />
      {list.map((l, i) => {
        const v = Math.abs(l.fpm), t = fpmTone(l.fpm);
        return (
          <g key={l.id} tabIndex={0} data-tip={`${l.origin} → ${l.dest}\n${minus(-v)} FPM`}>
            <line x1={x(i)} x2={x(i)} y1="6" y2={y(v)} stroke="var(--line)" strokeWidth="2" /><circle cx={x(i)} cy={y(v)} r="13" fill="transparent" />
            <circle className={t === 'go' ? 'd-soft' : t === 'mk' ? 'd-mid' : 'd-hard'} cx={x(i)} cy={y(v)} r="7" />
          </g>
        );
      })}
    </svg>
  );
}

function Aircraft({ a, now }: { a: FleetAircraft; now: number }) {
  return (
    <>
      <section className={`panel an-card${a.open ? ' vx-down' : ''}`}>
        <div className="vx-head">
          <b className="ltr">{a.reg}</b><span className="muted ltr">{[a.type, a.mtowT ? `${a.mtowT.toFixed(1)} t` : null].filter(Boolean).join(' · ')}</span>
          <span className="end">{a.open ? <Pill icon="lock" tone="bad" tip={`מושבת עד שהתיקון ישולם\nאפשר לטוס, אבל אי אפשר לסגור טיסה`}>מושבת</Pill> : <Pill icon="ok" tone="go">כשיר</Pill>}</span>
        </div>
        {a.open && (
          <div className="vx-repair">
            <Icon name="hard" />
            <div tabIndex={0} data-tip={TIER_LABEL[a.open.tier] ?? a.open.tier}><b className="ltr">{a.open.fpm == null ? '—' : minus(-Math.abs(a.open.fpm))} FPM</b><Route from={a.open.origin} to={a.open.dest} /></div>
            <span className="wait" tabIndex={0} data-tip="בלי תשלום המטוס משתחרר לבד, והסכום נרשם אוטומטית"><Icon name="hour" /><b>{untilDue(a.open.dueAt, now)}</b></span>
            <span className="end"><PayRepairButton id={a.open.id} cents={a.open.cents} long /></span>
          </div>
        )}
        <div className="vx-rings">
          {a.checks.map((c) => {
            const soon = c.leftHours <= 5;
            return <Ring key={c.kind} share={c.doneShare} tone={soon ? 'warn' : ''} icon={CHECK_ICON[c.kind]} value={`${c.leftHours < 10 ? c.leftHours.toFixed(1) : Math.round(c.leftHours)}h`} name={CHECK_SHORT[c.kind]}
              tip={`${CHECK_LABEL[c.kind]} · כל ${nf(c.everyHours)} שעות אוויר\nבעוד ${c.leftHours.toFixed(1)} שעות · ${usd(c.cents, false)}`} />;
          })}
          <div className="stats two boxed">
            <Stat icon="clock" name="שעות אוויר" tip="שעות אוויר מאז המעבר למערכת החדשה" value={a.airHours.toFixed(1)} />
            <Stat icon="plane" name="טיסות" value={a.flights} />
            <Stat icon="hard" name="נחיתות קשות" value={a.hardLandings} />
            <Stat icon="mx" name="טיפולים" tip="שולם על טיפולים ותיקונים" value={kusd(a.spentCents)} />
          </div>
        </div>
      </section>

      <div className="vx-two">
        <Panel icon="land" name="נחיתות" end={<span className="muted">ישן ← חדש</span>}><Landings list={a.landings} /></Panel>
        <Panel icon="fuel" name="במכלים">
          <div className="vx-left">
            <Tank small left={a.fuel?.kg ?? 0} top={a.fuel?.topKg ?? 0} />
            {a.fuel ? <b tabIndex={0} data-tip={`עובר לטיסה הבאה\nהמילוי הגדול ביותר: ${nf(Math.round(a.fuel.topKg))} ק״ג`}><bdi className="ltr">{nf(Math.round(a.fuel.kg))}</bdi> <small>kg</small></b> : <span className="muted">הטיסה האחרונה לא רשמה</span>}
            {a.fuel && <span className="x" tabIndex={0} data-tip="השווי של הדלק במכלים"><Icon name="coin" /><bdi className="ltr">{usd(a.fuel.cents, false)}</bdi></span>}
            {a.at && <span className="x" tabIndex={0} data-tip="המקום האחרון של המטוס"><Icon name="pin" />{a.at}</span>}
          </div>
        </Panel>
      </div>

      <Panel icon="history" name="היסטוריית תחזוקה">
        {a.history.length ? (
          <div className="vx-recent">
            {a.history.map((e) => {
              const [tone, icon, short, tip] = STATE[e.state], check = e.what === 'check';
              return (
                <div key={`${e.what}${e.flightId}${e.kind}`}>
                  <span className="muted">{ddmm(e.at)}</span>
                  <span className={check ? 'muted' : 'neg'}><Icon name={check ? CHECK_ICON[e.kind as NextCheck['kind']] ?? 'mx' : 'hard'} /></span>
                  <b>{check ? CHECK_LABEL[e.kind as NextCheck['kind']] ?? 'טיפול' : <bdi className="ltr">{e.fpm == null ? '—' : minus(-Math.abs(e.fpm))} FPM</bdi>}</b>
                  <Route from={e.origin} to={e.dest} /><Pill icon={icon} tone={tone} tip={tip}>{short}</Pill>
                  <b className="m neg"><bdi className="ltr">{usd(-e.cents)}</bdi></b>
                </div>
              );
            })}
          </div>
        ) : <div className="vx-note"><Icon name="ok" /><span>עוד לא היו טיפולים או תיקונים</span></div>}
      </Panel>
    </>
  );
}

export function FleetView({ fleet, now }: { fleet: FleetAircraft[]; now: number }) {
  if (!fleet.length) return <section className="panel"><div className="an-empty"><Icon name="plane" /><span>המטוס הראשון יופיע אחרי שתיסגר טיסה עם רישום</span></div></section>;
  return <div className="vx-stack">{fleet.map((a) => <Aircraft key={a.reg} a={a} now={now} />)}</div>;
}
