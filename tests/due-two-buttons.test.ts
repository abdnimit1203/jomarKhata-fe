/**
 * Owner, 2026-12-01: the due form shows two everyday buttons per party role instead of four.
 * The mapping to service entry types must not change, so old data and reports stay the same.
 */
import { describe, expect, it } from 'vitest';
import { DUE_CHOICES, entryOf, mainChoices, otherChoices } from '@/lib/dues';

describe('due form: two buttons', () => {
  it('customer: বাকি দেওয়া + টাকা পাওয়া', () => {
    expect(mainChoices('customer')).toEqual(['gave_credit', 'got']);
    expect(mainChoices(undefined)).toEqual(['gave_credit', 'got']);
  });

  it('supplier: বাকি নেওয়া + টাকা দেওয়া', () => {
    expect(mainChoices('supplier')).toEqual(['took_credit', 'paid']);
  });

  it('main + other always cover all four cases, with no repeats', () => {
    for (const role of ['customer', 'supplier'] as const) {
      const all = [...mainChoices(role), ...otherChoices(role)].sort();
      expect(all).toEqual(DUE_CHOICES.map((c) => c.key).sort());
    }
  });

  it('first button grows the balance, second settles it with money', () => {
    expect(entryOf(mainChoices('customer')[0])).toBe('manual_due_given');
    expect(entryOf(mainChoices('customer')[1])).toBe('customer_collection');
    expect(entryOf(mainChoices('supplier')[0])).toBe('manual_due_received');
    expect(entryOf(mainChoices('supplier')[1])).toBe('supplier_payment');
  });
});
