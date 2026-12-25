'use client';

import { Icon, type IconName } from '@/components/Icon';

// The four GSX numbers, typed in during the flight or in the completion form: the fuel bought (kg and its
// bill, ADR-062), ground handling and catering. The same fields in both places.
export type GsxText = { fuelKg: string; fuel: string; ground: string; catering: string };
const FIELDS: { k: keyof GsxText; icon: IconName; name: string; unit: string; label: string }[] = [
  { k: 'fuelKg', icon: 'fuelup', name: 'תדלוק', unit: 'kg', label: 'דלק שתודלק, בק״ג' },
  { k: 'fuel', icon: 'fuel', name: 'מחיר', unit: '$', label: 'מחיר התדלוק, בדולרים' },
  { k: 'ground', icon: 'ground', name: 'קרקע', unit: '$', label: 'צוות קרקע, בדולרים' },
  { k: 'catering', icon: 'food', name: 'קייטרינג', unit: '$', label: 'קייטרינג, בדולרים' },
];

export function GsxFields({ value, onChange }: { value: GsxText; onChange: (v: GsxText) => void }) {
  return (
    <div className="vx-gsx">
      {FIELDS.map((f) => (
        <label key={f.k} className="vx-in" data-tip={f.label}>
          <Icon name={f.icon} /><span className="nm">{f.name}</span>
          <input inputMode="decimal" placeholder="0" aria-label={f.label} value={value[f.k]} onChange={(e) => onChange({ ...value, [f.k]: e.target.value })} /><em>{f.unit}</em>
        </label>
      ))}
    </div>
  );
}
