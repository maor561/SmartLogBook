import type { IconName } from './Icon';

// Ledger lines everywhere on the site: code, full name, side, where a manual amount comes from, icon, one-word name.
export const LINES: [string, string, 'rev' | 'exp', string | undefined, IconName, string][] = [
  ['tickets', 'כרטיסים', 'rev', undefined, 'ticket', 'כרטיסים'], ['cargo', 'מטען', 'rev', undefined, 'cargo', 'מטען'],
  ['fuel', 'דלק', 'exp', 'GSX', 'fuel', 'דלק'], ['ground_handling', 'צוות קרקע', 'exp', 'GSX', 'ground', 'קרקע'], ['catering', 'קייטרינג', 'exp', 'GSX', 'food', 'קייטרינג'],
  ['crew', 'טייסים ודיילים', 'exp', undefined, 'crew', 'צוות'], ['maintenance', 'תחזוקה', 'exp', undefined, 'mx', 'תחזוקה'], ['airport_fees', 'עמלות נחיתה ושדה', 'exp', undefined, 'fees', 'שדה'],
  ['nav_charges', 'דמי ניווט', 'exp', undefined, 'nav', 'ניווט'], ['lease', 'חכירת מטוס', 'exp', undefined, 'lease', 'חכירה'],
  ['hard_landing', 'תיקונים אחרי נחיתה קשה', 'exp', undefined, 'hard', 'תיקונים'], ['maintenance_check', 'טיפולים תקופתיים', 'exp', undefined, 'check', 'טיפולים'],
  ['positioning', 'הקפצות צוות', 'exp', undefined, 'hop', 'הקפצות'], ['diversion', 'הסטות', 'exp', undefined, 'divert', 'הסטות'],
];
export const LINE: Record<string, { name: string; icon: IconName; short: string }> = {
  ...Object.fromEntries(LINES.map(([code, name, , , icon, short]) => [code, { name, icon, short }])),
  legacy_profit: { name: 'רווח (מערכת ישנה)', icon: 'history', short: 'מערכת ישנה' },
};
export const lineOf = (code: string) => LINE[code] ?? { name: code, icon: 'coin' as const, short: code };
export const pct = (x: number | null, d = 0) => (x == null ? '—' : `${(x * 100).toFixed(d)}%`);
