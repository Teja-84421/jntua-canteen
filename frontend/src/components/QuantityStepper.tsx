import { Minus, Plus } from "lucide-react";

interface Props {
  value: number;
  max: number;
  min?: number;
  onChange: (value: number) => void;
  label: string;
  size?: "sm" | "md";
}

export function QuantityStepper({ value, max, min = 0, onChange, label, size = "md" }: Props) {
  const box = size === "sm" ? "h-8 w-8" : "h-9 w-9";
  return (
    <div className="inline-flex items-center rounded-lg border border-line bg-white" role="group" aria-label={`Quantity of ${label}`}>
      <button type="button" aria-label={`Decrease ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)} className={`${box} flex items-center justify-center text-ink-700 transition hover:bg-primary-50 disabled:opacity-40`}><Minus className="h-4 w-4" /></button>
      <span className="w-8 text-center text-sm font-semibold tabular-nums" aria-live="polite">{value}</span>
      <button type="button" aria-label={`Increase ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)} className={`${box} flex items-center justify-center text-ink-700 transition hover:bg-primary-50 disabled:opacity-40`}><Plus className="h-4 w-4" /></button>
    </div>
  );
}
