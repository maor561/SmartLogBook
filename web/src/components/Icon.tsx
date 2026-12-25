// The site's icon set (sketch s16, ADR-065): one 24 × 24 grid, one stroke, drawn in the text colour.
// An icon never stands alone: a one-word name beside it, or a data-tip / aria-label on its container.
const PATHS = {
  plane: <><path d="M10.5 13.5 3 11l1.5-1.5 7 .5L16 5.5c1.2-1.2 3-1.5 3.5-1s.2 2.3-1 3.5L14 12.5l.5 7L13 21l-2.5-7.5Z"/><path d="m8 14-3 3"/></>,
  clock: <><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/></>,
  coin: <><circle cx="12" cy="12" r="8.5"/><path d="M14.8 9c-.5-1-1.5-1.4-2.8-1.4-1.6 0-2.8.8-2.8 2.1 0 3 5.7 1.5 5.7 4.5 0 1.4-1.3 2.2-2.9 2.2-1.4 0-2.5-.6-3-1.6M12 6v12"/></>,
  pct: <><path d="M18 6 6 18"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/></>,
  pax: <><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.5 2.5-6 6-6s6 2.5 6 6M15.5 5.2a3.2 3.2 0 0 1 0 5.6M17.5 14.5c2 .8 3.5 2.8 3.5 5.5"/></>,
  seat: <><path d="M7 3v9.5c0 1.4 1 2.5 2.5 2.5H16l2 6M7 8.5h5.5M5 12.5c.3 3.3 2 5 5 5h4.5"/></>,
  ontime: <><path d="M20 10.5A8.5 8.5 0 1 0 14 20"/><path d="M12 7v5l2 1.5M16 18l2 2 4-4.5"/></>,
  land: <><path d="M3 21h18"/><path d="m4.5 12.5 14 3.8c1.4.4 2.3-.2 2.5-1 .3-1-.7-2-2-2.3l-4-1.1L11 5.5 9 5l1 5.6-4-1.1L4.7 7 3.3 6.6l.4 4.7c0 .6.3 1 .8 1.2Z"/></>,
  ticket: <><path d="M3 9V6h18v3a3 3 0 0 0 0 6v3H3v-3a3 3 0 0 0 0-6Z"/><path d="M14.5 6v2M14.5 11v2M14.5 16v2"/></>,
  cargo: <><path d="m12 3 8.5 4.5v9L12 21l-8.5-4.5v-9L12 3Z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/></>,
  fuel: <><path d="M12 3c3.5 4.5 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 2.5-6.5 6-11Z"/><path d="M9 14.5c0 1.7 1.2 3 3 3"/></>,
  ground: <><path d="M2.5 16.5V8h10v8.5M12.5 11h4.5l4 3v2.5h-1.5M8.5 16.5H15M2.5 16.5H4"/><circle cx="6.2" cy="17" r="2"/><circle cx="17.3" cy="17" r="2"/></>,
  food: <><path d="M7 3v18M4 3v5c0 1.7 1.3 3 3 3s3-1.3 3-3V3M17 21v-7M17 14c-2 0-3-1.5-3-5 0-4 1.5-6 3-6v11Z"/></>,
  crew: <><path d="M5 8.5c0-1 3-3.5 7-3.5s7 2.5 7 3.5l-1.5 2.5h-11L5 8.5Z"/><path d="M7.5 11v2.5a4.5 4.5 0 0 0 9 0V11M4.5 21c.6-2 2.5-3 4.5-3h6c2 0 3.9 1 4.5 3M12 7v1.5"/></>,
  mx: <><path d="M20 7.5a5 5 0 0 1-6.7 5.5L7 19.5a2 2 0 0 1-3-3l6.5-6.3A5 5 0 0 1 16.5 4L13.5 7l3.5 3.5 3-3Z"/></>,
  fees: <><path d="M8.5 9.5 7 4h10l-1.5 5.5h-7ZM9.5 9.5V21M14.5 9.5V21M6 21h12M12 4V2M9.5 15h5"/></>,
  nav: <><circle cx="5.5" cy="18" r="2.2"/><circle cx="18.5" cy="6" r="2.2"/><path d="M7.7 18H14a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6.3"/></>,
  lease: <><circle cx="8" cy="15.5" r="4.5"/><path d="m11.3 12.3 8.2-8.3M16 7.5l3 3M13.5 10l2 2"/></>,
  hop: <><circle cx="7" cy="7.5" r="2.8"/><path d="M2.5 18.5c0-3 1.8-5.5 4.5-5.5s4.5 2.5 4.5 5.5M14 12h7.5M18.5 8.5 22 12l-3.5 3.5"/></>,
  star: <><path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 16.8l-5.3 2.9 1.1-5.9-4.3-4.1 5.9-.8L12 3.5Z"/></>,
  shield: <><path d="M12 3 5 5.5V11c0 4.5 2.8 8 7 10 4.2-2 7-5.5 7-10V5.5L12 3Z"/><path d="m9 11.5 2.2 2.2L15.2 9.7"/></>,
  smile: <><circle cx="12" cy="12" r="8.5"/><path d="M8.5 14c.8 1.5 2 2.2 3.5 2.2s2.7-.7 3.5-2.2M9 9.5v.5M15 9.5v.5"/></>,
  gauge: <><path d="M4.5 18a9 9 0 1 1 15 0M12 14l4-5"/><circle cx="12" cy="14.5" r="1.2"/></>,
  trophy: <><path d="M7.5 4h9v6a4.5 4.5 0 0 1-9 0V4ZM7.5 5.5H4c0 3 1.2 5 3.8 5.3M16.5 5.5H20c0 3-1.2 5-3.8 5.3M12 14.5V18M8.5 20.5c0-1.7 1.5-2.5 3.5-2.5s3.5.8 3.5 2.5h-7Z"/></>,
  pin: <><path d="M12 21c4-4.5 6.5-7.8 6.5-11a6.5 6.5 0 0 0-13 0c0 3.2 2.5 6.5 6.5 11Z"/><circle cx="12" cy="10" r="2.3"/></>,
  dist: <><path d="M3 12h18M6.5 8.5 3 12l3.5 3.5M17.5 8.5 21 12l-3.5 3.5"/></>,
  trend: <><path d="M3.5 17 9 11.5l4 3.5 7.5-8M15.5 7h5v5"/></>,
  book: <><path d="M5 4.5C5 3.7 5.7 3 6.5 3H19v18H6.5A1.5 1.5 0 0 1 5 19.5v-15ZM5 18h14M9 7.5h6"/></>,
  table: <><path d="M3.5 5h17v14h-17zM3.5 10h17M3.5 14.5h17M9.5 5v14"/></>,
  print: <><path d="M7 8V3.5h10V8M7 17H4V8.5h16V17h-3M7 14h10v6.5H7z"/></>,
  tag: <><path d="M4 6h16M12 6v13M8.5 19h7"/></>,
  soft: <><path d="M19.5 4.5C12 4 6 8 6 14.5c0 1 .2 2 .5 3M19.5 4.5c.5 8-3.5 13-9.5 13-1.3 0-2.5-.2-3.5-.5M4 20.5C6.5 15 10 11.5 14.5 9.5"/></>,
  hard: <><path d="M3 21h18M12 3v9M8.5 9l3.5 3.5L15.5 9" /><path d="m5 17 2-2M19 17l-2-2M12 18v-2" /></>,
  check: <><rect x="5" y="4.5" width="14" height="16.5" rx="1.5" /><path d="M9 4.5V3h6v1.5M9 13l2.2 2.2L15.5 11" /></>,
  divert: <><path d="M6 21V11a4 4 0 0 1 4-4h9M15.5 3.5 19 7l-3.5 3.5" /><path d="M6 7V3" /></>,
  history: <><path d="M4 5v4.5h4.5M4.5 9.5A8.5 8.5 0 1 1 3.5 13" /><path d="M12 8v4.5l3 1.8" /></>,
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">{PATHS[name]}</svg>;
}
