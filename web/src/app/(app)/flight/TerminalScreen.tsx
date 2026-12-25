import type { OfpSummary } from '@/lib/ofp';
import { sizeOf } from '@/lib/terminal/sim';
import { Icon } from '@/components/Icon';
import { FlightTabs, Head, type Tag } from './Parts';
import { Terminal } from './Terminal';

const SIZE_HE = { large: 'שדה גדול', medium: 'שדה בינוני', small: 'שדה קטן' } as const;

// The "טרמינל" tab (ADR-053): from a plan until PUSHBACK. Needs passengers and a
// scheduled OUT from the OFP; bags fall back to one per passenger.
export function TerminalScreen({ ofp, tag, airportType }: { ofp: OfpSummary; tag: Tag; airportType: string | null }) {
  const size = sizeOf(airportType);
  const pax = ofp.weights.pax, out = ofp.sched.out ? Date.parse(ofp.sched.out) : null;
  return (
    <div className="stack">
      <section className="panel">
        <FlightTabs active="terminal" />
        <div className="vx-body">
          <Head ofp={ofp} tag={tag} route>
            {pax != null && <><span className="x" data-tip="נוסעים"><Icon name="pax" />{pax}</span><span className="x" data-tip="מזוודות"><Icon name="bag" />{ofp.weights.bag_count ?? pax}</span></>}
            <span className="x" data-tip={SIZE_HE[size]}><Icon name="pin" /><bdi>{ofp.origin.icao}</bdi></span>
          </Head>
        </div>
        {pax && out ? (
          <Terminal
            input={{ seed: ofp.id, pax, bags: ofp.weights.bag_count, seats: ofp.aircraft.seats, outMs: out, size }}
            utcOffset={ofp.orig_utc_offset}
            title={[ofp.callsign, `${ofp.origin.icao}→${ofp.dest.icao}`].filter(Boolean).join(' ')}
          />
        ) : (
          <div className="pb small">בתוכנית חסרים מספר הנוסעים או שעת ה-OUT המתוכננת, ולכן אין סימולציה של הטרמינל.</div>
        )}
      </section>
    </div>
  );
}
