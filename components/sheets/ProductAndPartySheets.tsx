'use client';

import React, { useState } from 'react';
import { AlertCircle, History } from 'lucide-react';
import { ModalSheet } from '@/components/ui/ModalSheet';
import { NumericInput } from '@/components/ui/NumericInput';
import { useJomarkhata } from '@/context/JomarkhataContext';
import {
  dateInputToIso,
  formatBanglaNumber,
  formatDateInputDisplay,
  parseNumericInput,
  PRODUCT_CATEGORIES,
  PRODUCT_UNITS,
  toDateInputValue,
} from '@/lib/format';
import { DateInput } from '@/components/ui/DateInput';
import { STOCK_ADD_REASONS, STOCK_REMOVE_REASONS, stockHistory } from '@/lib/stockHistory';
import type { Party, PartyRole, Product } from '@/types/domain';
import { SimpleSelect } from '@/components/ui/select';
import { SegmentedControl } from '@/components/ui/segmented';
import { ReqStar } from '@/components/ui/RequiredHint';
import { PhoneInput } from '@/components/ui/PhoneInput';

export function ProductFormSheet({
  open,
  editProduct,
  onClose,
}: {
  open: boolean;
  editProduct?: Product | null;
  onClose: () => void;
}) {
  const { data, actions } = useJomarkhata();
  const [name, setName] = useState(() => editProduct?.name ?? '');
  const [category, setCategory] = useState<string>(
    () => editProduct?.category ?? PRODUCT_CATEGORIES[0]
  );
  const [unit, setUnit] = useState<string>(() => editProduct?.unit ?? PRODUCT_UNITS[0]);
  const [purchasePrice, setPurchasePrice] = useState(() =>
    editProduct ? String(editProduct.purchasePrice) : ''
  );
  const [sellingPrice, setSellingPrice] = useState(() =>
    editProduct ? String(editProduct.sellingPrice) : ''
  );
  const [stockQty, setStockQty] = useState(() =>
    editProduct ? String(editProduct.stockQty) : '0'
  );
  const [lowStockThreshold, setLowStockThreshold] = useState(() =>
    editProduct
      ? String(editProduct.lowStockThreshold)
      : String(data?.businessProfile.defaultLowStockThreshold ?? 8)
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim()) {
      setFormError('পণ্যের নাম লিখুন।');
      return;
    }

    setIsSubmitting(true);
    try {
      if (editProduct) {
        await actions.updateProduct(editProduct.id, {
          name: name.trim(),
          category,
          unit,
          purchasePrice: parseNumericInput(purchasePrice),
          sellingPrice: parseNumericInput(sellingPrice),
          lowStockThreshold: parseNumericInput(lowStockThreshold),
        });
      } else {
        await actions.createProduct({
          name: name.trim(),
          category,
          unit,
          purchasePrice: parseNumericInput(purchasePrice),
          sellingPrice: parseNumericInput(sellingPrice),
          stockQty: parseNumericInput(stockQty),
          lowStockThreshold: parseNumericInput(lowStockThreshold),
        });
      }
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'সংরক্ষণ করা যায়নি।');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={editProduct ? 'পণ্যের তথ্য সংশোধন' : 'নতুন পণ্য যোগ করুন'}
      tone="indigo"
      icon="stock"
      subtitle="প্রোডাক্ট লিস্ট সম্পূর্ণ ঐচ্ছিক — স্টক ও লাভের হিসাব সহজ করে"
      footer={
        <button
          type="submit"
          form="product-form"
          disabled={isSubmitting}
          className="flex h-12 w-full items-center justify-center rounded-2xl bg-primary-gradient text-base font-semibold text-on-primary hover:brightness-[0.97] disabled:opacity-50"
        >
          {isSubmitting ? 'সংরক্ষণ হচ্ছে...' : 'পণ্য সংরক্ষণ করুন'}
        </button>
      }
    >
      <form id="product-form" onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div className="flex items-start gap-2 rounded-2xl bg-danger-soft p-3 text-xs font-medium text-danger">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-muted">পণ্যের নাম <ReqStar /></label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="যেমন: মিনিকেট চাল (১ কেজি)"
            autoFocus
            className="h-12 w-full rounded-xl border border-border-strong bg-surface px-3.5 text-sm text-ink focus:border-primary-ink focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-ink-muted">ক্যাটাগরি</label>
            <SimpleSelect
              value={category}
              onValueChange={setCategory}
              aria-label="ক্যাটাগরি"
              options={PRODUCT_CATEGORIES.map((c) => ({ value: c, label: c }))}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-ink-muted">একক (Unit)</label>
            <SimpleSelect
              value={unit}
              onValueChange={setUnit}
              aria-label="একক"
              options={PRODUCT_UNITS.map((u) => ({ value: u, label: u }))}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-muted">ক্রয়মূল্য</label>
            <NumericInput value={purchasePrice} onChange={(raw) => setPurchasePrice(raw)} placeholder="০" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-muted">বিক্রয়মূল্য</label>
            <NumericInput value={sellingPrice} onChange={(raw) => setSellingPrice(raw)} placeholder="০" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {!editProduct && (
            <div>
              <label className="mb-1 block text-xs text-ink-muted">বর্তমান স্টক</label>
              <NumericInput value={stockQty} onChange={(raw) => setStockQty(raw)} placeholder="০" suffix={unit} />
            </div>
          )}
          <div className={editProduct ? 'col-span-2' : ''}>
            <label className="mb-1 block text-xs text-ink-muted">কম স্টক সতর্কতা সীমা</label>
            <NumericInput
              value={lowStockThreshold}
              onChange={(raw) => setLowStockThreshold(raw)}
              placeholder="৮"
              suffix={unit}
            />
          </div>
        </div>
      </form>
    </ModalSheet>
  );
}

export function StockAdjustSheet({
  open,
  product,
  onClose,
}: {
  open: boolean;
  product: Product | null;
  onClose: () => void;
}) {
  const { actions } = useJomarkhata();
  const [direction, setDirection] = useState<'add' | 'remove'>('add');
  const [qtyRaw, setQtyRaw] = useState('');
  const [note, setNote] = useState('');
  const [dateValue, setDateValue] = useState(() => toDateInputValue(new Date()));
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!product) return null;
  const qty = Math.max(0, parseNumericInput(qtyRaw));
  const reasons = direction === 'remove' ? STOCK_REMOVE_REASONS : STOCK_ADD_REASONS;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (qty <= 0) return;
    setIsSubmitting(true);
    try {
      await actions.adjustProductStock(product.id, direction === 'add' ? qty : -qty, note.trim() || undefined, dateInputToIso(dateValue));
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title="স্টক সমন্বয়"
      tone="indigo"
      icon="stock"
      subtitle={`${product.name} · বর্তমান স্টক ${formatBanglaNumber(product.stockQty)} ${product.unit}`}
      footer={
        <button
          type="submit"
          form="stock-adjust-form"
          disabled={isSubmitting || qty <= 0}
          className="flex h-12 w-full items-center justify-center rounded-2xl bg-primary-gradient text-base font-semibold text-on-primary hover:brightness-[0.97] disabled:opacity-50"
        >
          {isSubmitting ? 'আপডেট হচ্ছে...' : 'স্টক হালনাগাদ করুন'}
        </button>
      }
    >
      <form id="stock-adjust-form" onSubmit={handleSubmit} className="space-y-4">
        <SegmentedControl
          aria-label="স্টক সমন্বয়"
          variant="track"
          fullWidth={true}
          value={direction}
          onValueChange={setDirection}
          activeTone={(v) => (v === 'remove' ? 'danger' : 'primary')}
          options={[
            { value: 'add', label: 'স্টক যোগ করুন (+)' },
            { value: 'remove', label: 'স্টক কমান (-)' },
          ]}
        />

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-ink-muted">পরিমাণ <ReqStar /></label>
          <NumericInput value={qtyRaw} onChange={(raw) => setQtyRaw(raw)} suffix={product.unit} inputSize="lg" autoFocus />
        </div>

        <div>
          <label className="mb-1.5 block text-xs text-ink-muted">কারণ (ঐচ্ছিক)</label>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {reasons.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={note === r}
                onClick={() => setNote(note === r ? '' : r)}
                className={`min-h-9 rounded-full border px-3 text-xs font-semibold ${
                  note === r ? 'border-primary-ink bg-secondary text-primary-ink' : 'border-border-strong bg-white text-ink-muted'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="যেমন: ভাই ৬টা নিয়ে গেছে"
            className="h-11 w-full rounded-xl border border-border-strong bg-surface px-3.5 text-sm text-ink focus:border-primary-ink focus:bg-white focus:outline-none"
          />
          {direction === 'remove' && (
            <p className="mt-1.5 text-xs leading-snug text-ink-muted">
              টাকা পাবেন? তাহলে এখানে নয় — বিক্রি হিসেবে লিখুন (না দিলে বাকি)।
            </p>
          )}
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-ink-muted">তারিখ</span>
          <DateInput value={dateValue} onChange={setDateValue} aria-label="স্টক বদলের তারিখ" />
        </div>
      </form>
    </ModalSheet>
  );
}

/**
 * "ইতিহাস" (owner, 2026-12-03): one product's stock by date — when it was bought, sold, or taken
 * out without a sale (e.g. the brother took 6). Read-only.
 */
export function StockHistorySheet({
  open,
  product,
  onClose,
}: {
  open: boolean;
  product: Product;
  onClose: () => void;
}) {
  const { data, openSheet } = useJomarkhata();
  const live = data?.products.find((p) => p.id === product.id) ?? product;
  const { rows, totals, transferred } = stockHistory(data?.stockMovements ?? [], product.id);
  const qty = (n: number) => `${formatBanglaNumber(n)} ${live.unit}`;

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={`${live.name} — ইতিহাস`}
      tone="indigo"
      icon="stock"
      subtitle={`এখন স্টক ${qty(live.stockQty)}`}
      footer={
        <button
          type="button"
          onClick={() => openSheet({ type: 'stock_adjust', product: live })}
          className="flex h-12 w-full items-center justify-center rounded-2xl bg-primary-gradient text-base font-semibold text-on-primary"
        >
          স্টক যোগ / কমান
        </button>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {[
            { label: 'মোট কেনা', value: totals.bought, cls: 'text-success' },
            { label: 'মোট বিক্রি', value: totals.sold, cls: 'text-primary-ink' },
            { label: 'হাতে যোগ', value: totals.addedByHand, cls: 'text-success' },
            { label: 'বিক্রি ছাড়া বাদ', value: totals.removedByHand, cls: 'text-danger' },
            ...(transferred > 0
              ? [{ label: 'মোট ট্রান্সফার', value: transferred, cls: 'text-warning-ink' }]
              : []),
          ].map((t) => (
            <div key={t.label} className="rounded-2xl bg-white p-3 shadow-card">
              <p className="text-xs text-ink-muted">{t.label}</p>
              <p className={`text-base font-bold tabular-nums ${t.cls}`}>{qty(t.value)}</p>
            </div>
          ))}
        </div>

        {rows.length === 0 ? (
          <div className="rounded-2xl bg-canvas p-5 text-center">
            <History className="mx-auto h-7 w-7 text-ink-subtle" />
            <p className="mt-2 text-sm font-medium text-ink">এখনো কোনো কেনা, বিক্রি বা স্টক বদল নেই</p>
          </div>
        ) : (
          <ul className="space-y-2" data-testid="stock-history">
            {rows.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white p-3 shadow-card">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-ink">
                    {r.label} <span className="font-normal text-ink-muted">· {formatDateInputDisplay(r.date)}</span>
                  </p>
                  {r.note && <p className="truncate text-xs text-ink-muted">{r.note}</p>}
                </div>
                <p
                  className={`shrink-0 text-base font-bold tabular-nums ${
                    r.tone === 'fix' ? 'text-ink-muted' : r.deltaQty > 0 ? 'text-success' : 'text-danger'
                  }`}
                >
                  {r.deltaQty > 0 ? '+' : '−'}
                  {qty(Math.abs(r.deltaQty))}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </ModalSheet>
  );
}

export function PartyFormSheet({
  open,
  defaultRole = 'customer',
  editParty,
  onClose,
}: {
  open: boolean;
  defaultRole?: PartyRole;
  editParty?: Party | null;
  onClose: () => void;
}) {
  const { actions } = useJomarkhata();
  const [role, setRole] = useState<PartyRole>(() => editParty?.role ?? defaultRole);
  const [name, setName] = useState(() => editParty?.name ?? '');
  const [phone, setPhone] = useState(() => editParty?.phone ?? '');
  const [address, setAddress] = useState(() => editParty?.address ?? '');
  const [openingDue, setOpeningDue] = useState('');
  // null = the usual side for this role (customer → নেবো, supplier → দেবো)
  const [openingDir, setOpeningDir] = useState<'receivable' | 'payable' | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim()) {
      setFormError('নাম লেখা বাধ্যতামূলক।');
      return;
    }
    setIsSubmitting(true);
    try {
      if (editParty) {
        await actions.updateParty(editParty.id, {
          name: name.trim(),
          phone: phone.trim(),
          address: address.trim(),
        });
      } else {
        await actions.createParty({
          name: name.trim(),
          phone: phone.trim(),
          address: address.trim(),
          role,
          openingDue: parseNumericInput(openingDue),
          openingDirection: openingDir ?? (role === 'customer' ? 'receivable' : 'payable'),
        });
      }
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'সংরক্ষণ করা যায়নি।');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      tone="purple"
      icon="party-list"
      title={editParty ? 'তথ্য সংশোধন' : role === 'customer' ? 'নতুন কাস্টমার যোগ করুন' : 'নতুন সাপ্লায়ার যোগ করুন'}
      footer={
        <button
          type="submit"
          form="party-form"
          disabled={isSubmitting}
          className="flex h-12 w-full items-center justify-center rounded-2xl bg-primary-gradient text-base font-semibold text-on-primary hover:brightness-[0.97] disabled:opacity-50"
        >
          {isSubmitting ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
        </button>
      }
    >
      <form id="party-form" onSubmit={handleSubmit} className="space-y-4">
        {!editParty && (
          <SegmentedControl
            aria-label="ধরন"
            variant="track"
            fullWidth={true}
            value={role}
            onValueChange={setRole}
            options={[
              { value: 'customer', label: 'কাস্টমার' },
              { value: 'supplier', label: 'সাপ্লায়ার' },
            ]}
          />
        )}

        {formError && (
          <div className="flex items-start gap-2 rounded-2xl bg-danger-soft p-3 text-xs font-medium text-danger">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-muted">নাম <ReqStar /></label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={role === 'customer' ? 'কাস্টমারের নাম লিখুন' : 'সাপ্লায়ার বা প্রতিষ্ঠানের নাম'}
            autoFocus
            className="h-12 w-full rounded-xl border border-border-strong bg-surface px-3.5 text-sm text-ink focus:border-primary-ink focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-ink-muted">মোবাইল নম্বর (ঐচ্ছিক)</label>
          <PhoneInput value={phone} onChange={setPhone} aria-label="মোবাইল নম্বর" />
        </div>

        <div>
          <label className="mb-1 block text-xs text-ink-muted">ঠিকানা (ঐচ্ছিক)</label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="এলাকা বা বাজারের নাম"
            className="h-11 w-full rounded-xl border border-border-strong bg-surface px-3.5 text-sm text-ink focus:border-primary-ink focus:bg-white focus:outline-none"
          />
        </div>

        {!editParty && (
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-ink-muted">আগের বাকি (ঐচ্ছিক)</label>
            {/* demo feedback: which side was fixed by role — now a clear choice, no minus sign needed */}
            <div className="mb-2 grid grid-cols-2 gap-2">
              {(['receivable', 'payable'] as const).map((d) => {
                const on = (openingDir ?? (role === 'customer' ? 'receivable' : 'payable')) === d;
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setOpeningDir(d)}
                    className={`h-11 rounded-xl border-2 text-sm font-bold ${
                      on ? (d === 'receivable' ? 'border-success bg-success-soft text-success' : 'border-danger bg-danger-soft text-danger') : 'border-border bg-white text-ink-muted'
                    }`}
                  >
                    {d === 'receivable' ? 'আমি নেবো' : 'আমি দেবো'}
                  </button>
                );
              })}
            </div>
            <NumericInput value={openingDue} onChange={(raw) => setOpeningDue(raw)} placeholder="০" />
          </div>
        )}
      </form>
    </ModalSheet>
  );
}
