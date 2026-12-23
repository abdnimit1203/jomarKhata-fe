'use client';

/**
 * Product rows of the sale and purchase forms (owner, 23/12/2026: "সব এক দেখায়"). Each product has
 * its own colour and first letter, the same in the list and in the chosen box, so two products are
 * told apart without reading.
 */
import { Minus, Plus } from 'lucide-react';
import { formatBanglaNumber, formatTaka } from '@/lib/format';
import { FeatureIcon, type FeatureTone } from './FeatureIcon';
import { NumericInput } from './NumericInput';

const TONES: FeatureTone[] = ['purple', 'orange', 'teal', 'blue', 'gold', 'red', 'green', 'sky', 'indigo'];

/** By place in the shop's product list: neighbours always differ, and a product keeps its colour. */
export function productTone(products: { id: string }[], id?: string | null): FeatureTone {
  return TONES[Math.max(0, products.findIndex((p) => p.id === id)) % TONES.length];
}

function Mark({ tone, name }: { tone: FeatureTone; name: string }) {
  return (
    <FeatureIcon tone={tone} size="sm" className="h-9 w-9 text-base font-bold">
      {name.trim().charAt(0)}
    </FeatureIcon>
  );
}

const STEP = 'flex h-10 w-9 shrink-0 items-center justify-center rounded-xl active:scale-95';

export function ProductPickRow({
  tone,
  name,
  detail,
  qty,
  onStep,
}: {
  tone: FeatureTone;
  name: string;
  detail: string;
  qty: number;
  onStep: (by: 1 | -1) => void;
}) {
  return (
    <div className={`flex items-center gap-2.5 px-2 py-1.5 ${qty > 0 ? 'bg-secondary' : ''}`}>
      <Mark tone={tone} name={name} />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm leading-tight font-semibold break-words text-ink">{name}</p>
        <p className="text-xs text-ink-muted tabular-nums">{detail}</p>
      </div>
      {qty > 0 && (
        <>
          <button type="button" onClick={() => onStep(-1)} aria-label="কমান" className={`${STEP} bg-white text-ink`}>
            <Minus className="h-4 w-4" />
          </button>
          <span className="min-w-5 text-center text-base font-bold text-primary-ink tabular-nums">{formatBanglaNumber(qty)}</span>
        </>
      )}
      <button
        type="button"
        onClick={() => onStep(1)}
        aria-label="যোগ করুন"
        className={`${STEP} ${qty > 0 ? 'bg-primary-gradient text-on-primary' : 'border border-border-strong bg-white text-primary-ink'}`}
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

/** A chosen product: name and total on one line, quantity × price under it. */
export function ChosenProductRow({
  tone,
  name,
  unit,
  qtyRaw,
  onQty,
  price,
}: {
  tone: FeatureTone;
  name: string;
  unit?: string;
  qtyRaw: string;
  onQty: (raw: string, n: number) => void;
  /** Left out for a transfer (no money). */
  price?: { label: string; raw: string; onChange: (raw: string, n: number) => void; total: number };
}) {
  return (
    <div className="space-y-1.5 rounded-xl bg-white p-2.5">
      <div className="flex items-center gap-2">
        <Mark tone={tone} name={name} />
        <p className="min-w-0 flex-1 text-sm leading-tight font-semibold break-words text-ink">{name}</p>
        {price && <p className="shrink-0 text-sm font-bold text-ink tabular-nums">{formatTaka(price.total)}</p>}
      </div>
      <div className={price ? 'grid grid-cols-2 gap-2' : ''}>
        <label className="min-w-0 text-xs text-ink-muted">
          পরিমাণ{unit ? ` (${unit})` : ''}
          <NumericInput value={qtyRaw} onChange={onQty} suffix="" />
        </label>
        {price && (
          <label className="min-w-0 text-xs text-ink-muted">
            {price.label}
            <NumericInput value={price.raw} onChange={price.onChange} />
          </label>
        )}
      </div>
    </div>
  );
}
