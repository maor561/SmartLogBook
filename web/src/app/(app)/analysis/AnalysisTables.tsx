import type { LogFlight } from '@/lib/logbook-filter';
import { aircraft, groundByAirport, network, ops, routes, units, type Range } from '@/lib/analysis';
import { hm, usd } from '@/lib/format';
import { LINES, pct } from '@/components/lines';

// The exact figures behind the visual screen (ADR-065): shown by the table button, and always in print.
export function AnalysisTables({ list, flights, range, pnl }: { list: LogFlight[]; flights: LogFlight[]; range: Range; pnl: Record<string, number> }) {
  const U = units(list), G = groundByAirport(list), R = routes(list), O = ops(list), A = aircraft(list), N = network(list, flights, range);
  const revTotal = LINES.filter((l) => l[2] === 'rev').reduce((s, [c]) => s + (pnl[c] ?? 0), 0);
  const netTotal = Object.values(pnl).reduce((s, v) => s + v, 0);
  const legacy = pnl.legacy_profit ?? 0;
  return (
      <div className="an-grid">
        {/* 2 · P&L — direct SUM over ledger_lines */}
        <section className="panel w12">
          <div className="panel-head"><span className="label">רווח והפסד לפי סעיף</span><span className="small">סכום ישיר של ספר החשבונות</span></div>
          <div style={{ overflowX: 'auto' }}>
            <table className="tbl">
              <thead><tr><th>סעיף</th><th className="n">סכום</th><th className="n">מההכנסות</th><th /></tr></thead>
              <tbody>
                <tr className="grp"><td colSpan={4}>הכנסות</td></tr>
                {LINES.filter((l) => l[2] === 'rev').map(([c, n]) => <PnlRow key={c} name={n} cents={pnl[c] ?? 0} rev={revTotal} />)}
                <tr className="grp"><td colSpan={4}>הוצאות</td></tr>
                {LINES.filter((l) => l[2] === 'exp').map(([c, n, , tag]) => <PnlRow key={c} name={n} tag={tag} cents={pnl[c] ?? 0} rev={revTotal} />)}
                {legacy !== 0 && <><tr className="grp"><td colSpan={4}>טיסות היסטוריות</td></tr><PnlRow name="רווח (מערכת ישנה)" cents={legacy} rev={0} /></>}
                <tr className="tot"><td>רווח נקי</td><td className={`n ${netTotal < 0 ? 'neg' : 'pos'}`}>{usd(netTotal)}</td><td className="n">{revTotal ? pct((netTotal - legacy) / revTotal, 1) : '—'}</td><td /></tr>
              </tbody>
            </table>
          </div>
          <div className="units">
            <div><div className="label">הכנסה למושב-מייל <span className="small">RASM</span></div><div className="v">{U.rasmCents == null ? '—' : `${U.rasmCents.toFixed(1)}¢`}</div></div>
            <div><div className="label">עלות למושב-מייל <span className="small">CASM</span></div><div className="v">{U.casmCents == null ? '—' : `${U.casmCents.toFixed(1)}¢`}</div></div>
            <div><div className="label">רווח לשעת בלוק</div><div className="v"><bdi className="ltr">{U.perBlockHourCents == null ? '—' : usd(Math.round(U.perBlockHourCents))}</bdi></div></div>
            <div><div className="label">רווח לטיסה</div><div className="v"><bdi className="ltr">{U.perFlightCents == null ? '—' : usd(Math.round(U.perFlightCents))}</bdi></div></div>
          </div>
        </section>

        {/* 4 · ground costs */}
        <section className="panel w12">
          <div className="panel-head"><span className="label">עלויות קרקע לפי שדה</span><span className="small">מהסכומים שאתה מזין מ-GSX: איפה יקר לנחות?</span></div>
          {G.length ? (
            <div style={{ overflowX: 'auto' }}>
              <table className="tbl">
                <thead><tr><th>שדה</th><th className="n">טיפולים</th><th className="n">צוות קרקע, ממוצע</th><th className="n">מול הממוצע</th><th className="n">קייטרינג לנוסע</th><th className="n">דלק ל-NM</th></tr></thead>
                <tbody>
                  {G.map((g) => (
                    <tr key={g.icao}>
                      <td><bdi>{g.icao}</bdi></td><td className="n">{g.n}</td><td className="n">{usd(Math.round(g.groundAvgCents), false)}</td>
                      <td className={`n ${g.vsAvg > 0.1 ? 'neg' : g.vsAvg < -0.1 ? 'pos' : ''}`}>{`${g.vsAvg >= 0 ? '+' : '−'}${Math.abs(g.vsAvg * 100).toFixed(0)}%`}</td>
                      <td className="n">{g.cateringPerPaxCents == null ? '—' : `$${(g.cateringPerPaxCents / 100).toFixed(2)}`}</td>
                      <td className="n">{g.fuelPerNmCents == null ? '—' : `$${(g.fuelPerNmCents / 100).toFixed(2)}`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="pb small">אין עדיין סכומי GSX בתקופה.</div>}
        </section>

        {/* 5 · routes */}
        <section className="panel">
          <div className="panel-head"><span className="label">מסלולים</span><span className="small">לפי רווח לשעת בלוק</span></div>
          <div style={{ overflowX: 'auto' }}>
            <table className="tbl">
              <thead><tr><th>מסלול</th><th className="n">טיסות</th><th className="n">תפוסה</th><th className="n">רווח/שעה</th><th className="n">שוליים</th></tr></thead>
              <tbody>
                {R.map((r) => (
                  <tr key={`${r.o}${r.d}`}>
                    <td><bdi>{r.o}</bdi> ← <bdi>{r.d}</bdi></td><td className="n">{r.n}</td><td className="n">{pct(r.lf)}</td>
                    <td className={`n ${r.netCents < 0 ? 'neg' : 'pos'}`}>{r.perHourCents == null ? '—' : usd(Math.round(r.perHourCents))}</td><td className="n">{pct(r.margin)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 6 · ops */}
        <section className="panel">
          <div className="panel-head"><span className="label">דיוק ותפעול</span><span className="small">מהזמנים האמיתיים ב-VATSIM</span></div>
          <table className="tbl">
            <thead><tr><th>מדד</th><th className="n">ערך</th></tr></thead>
            <tbody>
              <tr><td>יציאה בזמן (עד 15 דק׳ מה-PUSHBACK המתוכנן)</td><td className="n pos">{pct(O.otp)}</td></tr>
              <tr><td>טיסות שלא חרגו במשך (עד 15 דק׳ מהבלוק המתוכנן)</td><td className="n pos">{pct(O.durOk)}</td></tr>
              <tr><td>יציאות באיחור</td><td className="n">{O.late}</td></tr>
              <tr><td>יציאות מוקדמות</td><td className="n">{O.early}</td></tr>
              <tr><td>בלוק בפועל מול מתוכנן</td><td className="n">{O.blockVsPlanMin == null ? '—' : `${O.blockVsPlanMin >= 0 ? '+' : '−'}${Math.abs(Math.round(O.blockVsPlanMin))} דק׳`}</td></tr>
              {O.taxiOut.map((t) => <tr key={t.icao}><td>זמן הסעה להמראה · <bdi>{t.icao}</bdi></td><td className="n">{Math.round(t.min)} דק׳</td></tr>)}
            </tbody>
          </table>
        </section>

        {/* 8 · aircraft */}
        <section className="panel w12">
          <div className="panel-head"><span className="label">מטוסים</span><span className="small">לפי רישום</span></div>
          <table className="tbl">
            <thead><tr><th>רישום</th><th className="n">טיסות</th><th className="n">שעות</th><th className="n">מחזורים</th><th className="n">רווח/שעה</th></tr></thead>
            <tbody>
              {A.map((a) => (
                <tr key={a.reg}><td><bdi>{a.reg}</bdi> <span className="small">{a.type}</span></td><td className="n">{a.n}</td><td className="n">{hm(a.min)}</td><td className="n">{a.n}</td>
                  <td className={`n ${a.net < 0 ? 'neg' : 'pos'}`}>{a.perHourCents == null ? '—' : usd(Math.round(a.perHourCents))}</td></tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* 9 · network */}
        <section className="panel w12">
          <div className="panel-head"><span className="label">רשת ואיכות נתונים</span><span className="small">הקפצות, הסטות, יעדים חדשים ומקור הטיסות</span></div>
          <div className="units u6">
            <div><div className="label">הקפצות צוות</div><div className="v">{N.positioning.n} · <bdi className="ltr">{usd(N.positioning.cents, false)}</bdi></div></div>
            <div><div className="label">הסטות</div><div className="v">{N.diversions.n} · <bdi className="ltr">{usd(N.diversions.cents, false)}</bdi></div></div>
            <div><div className="label">שדות שונים</div><div className="v">{N.airports}</div></div>
            <div><div className="label">שדות חדשים בתקופה</div><div className="v">{N.newAirports ?? '—'}</div></div>
            <div><div className="label">מקור: נעקבה</div><div className="v">{N.tracked}/{list.length}</div></div>
            <div><div className="label">חלקית או ידנית</div><div className="v">{N.partialOrManual}</div></div>
          </div>
        </section>
      </div>
  );
}

function PnlRow({ name, cents, rev, tag }: { name: string; cents: number; rev: number; tag?: string }) {
  const p = rev ? Math.abs(cents) / rev : 0;
  return (
    <tr className={cents === 0 ? 'zero' : undefined}>
      <td>{name}{tag && <span className="small"> ({tag})</span>}</td>
      <td className={`n ${cents > 0 ? 'pos' : ''}`}>{usd(cents)}</td>
      <td className="n small">{rev ? `${(p * 100).toFixed(1)}%` : ''}</td>
      <td><span className="pctbar" style={{ width: `${Math.min(120, p * 240)}px` }} /></td>
    </tr>
  );
}
