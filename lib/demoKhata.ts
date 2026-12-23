/** The try-it khata on the landing page: pure sums, kept in memory only. Nothing is stored or sent. */
export type DemoKind = 'sale' | 'due' | 'collect' | 'expense';
export interface DemoLine {
  id: number;
  kind: DemoKind;
  text: string;
  amount: number;
  /** Written while the demo's internet switch was off: not copied online yet. */
  waiting: boolean;
}
export interface DemoKhata {
  cash: number;
  due: number;
  sales: number;
  expense: number;
  lines: DemoLine[];
}

const TEXT: Record<DemoKind, string[]> = {
  sale: ['চাল, ডাল বিক্রি', 'নগদ বিক্রি', 'তেল, সাবান বিক্রি'],
  due: ['করিম ভাই বাকি নিলেন', 'সালমা আপা বাকি নিলেন', 'রফিক চাচা বাকি নিলেন'],
  collect: ['করিম ভাই টাকা দিলেন', 'সালমা আপা টাকা দিলেন', 'রফিক চাচা টাকা দিলেন'],
  expense: ['দোকানের চা-নাশতা', 'বিদ্যুৎ বিল', 'ভ্যান ভাড়া'],
};
/** The page shows the newest few lines only. */
const KEEP = 4;

export const DEMO_START: DemoKhata = {
  cash: 1500,
  due: 500,
  sales: 1000,
  expense: 0,
  lines: [
    { id: 2, kind: 'due', text: 'করিম ভাই বাকি নিলেন', amount: 500, waiting: false },
    { id: 1, kind: 'sale', text: 'নগদ বিক্রি', amount: 500, waiting: false },
  ],
};

/** What can be written now: nobody pays back more than is owed, no spending more than the cash. */
export function demoAmount(k: DemoKhata, kind: DemoKind, amount: number): number {
  return kind === 'collect' ? Math.min(amount, k.due) : kind === 'expense' ? Math.min(amount, k.cash) : amount;
}

export function writeDemo(k: DemoKhata, kind: DemoKind, wanted: number, online: boolean): DemoKhata {
  const amount = demoAmount(k, kind, wanted);
  if (amount <= 0) return k;
  const id = (k.lines[0]?.id ?? 0) + 1;
  const line: DemoLine = { id, kind, amount, text: TEXT[kind][id % TEXT[kind].length], waiting: !online };
  return {
    cash: k.cash + (kind === 'sale' || kind === 'collect' ? amount : kind === 'expense' ? -amount : 0),
    due: k.due + (kind === 'due' ? amount : kind === 'collect' ? -amount : 0),
    // goods given on credit are a sale too, as in the app
    sales: k.sales + (kind === 'sale' || kind === 'due' ? amount : 0),
    expense: k.expense + (kind === 'expense' ? amount : 0),
    lines: [line, ...k.lines].slice(0, KEEP),
  };
}

/** The internet is back: every waiting line now has an online copy. */
export const demoOnline = (k: DemoKhata): DemoKhata => ({ ...k, lines: k.lines.map((l) => ({ ...l, waiting: false })) });
