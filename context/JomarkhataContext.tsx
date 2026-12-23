'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { SheetGuardContext } from '@/lib/sheet-guard';
import { toFriendlyError } from '@/lib/errors';
import { guardActions, writes } from '@/lib/actions';
import { khataFromOtherAccount, CLOUD_BASE_EVENT, khataWasReset, noteCloudError, setCloudAccount } from '@/lib/cloudBackup';
import { rememberLogin } from '@/lib/lastLogin';
import { deltaSync, syncState, type DeltaSummary } from '@/lib/deltaSync';
import { khataWriteCount } from '@/db/writeCounter';
import { timed } from '@/lib/perf';
import { decideAccess, type AccessDecision, type CachedSubscription } from '@/lib/access-policy';
import { authFromSession, LOCAL_AUTH, type AuthState } from '@/lib/auth';
import { authProvider, refreshSession, syncShopProfile } from '@/lib/auth-firebase';

/** Actions that change records. Blocked when access is read-only (view + export always work). */
export const READ_ONLY_MESSAGE = 'সাবস্ক্রিপশনের মেয়াদ শেষ — এখন শুধু হিসাব দেখা ও ব্যাকআপ নেওয়া যাবে।';
const DAY_MS = 24 * 60 * 60 * 1000;
import type { BackupPreview } from '@/lib/backup';
import {
  jomarkhataService,
  type AppDataSnapshot,
  type CreateExpenseInput,
  type CreatePurchaseInput,
  type CreateSaleInput,
  type RecordDueEntryInput,
  type NewShopInput,
  type StartupPhase,
  type StartupState,
  type TransferStockInput,
} from '@/services/jomarkhataService';
import { computeCurrentBalances } from '@/services/financeCalculator';
import type {
  AppRoute,
  ChannelOpeningBalances,
  CurrentBalancesSummary,
  DbMode,
  DueTransaction,
  ExpenseRecord,
  Party,
  PartyRole,
  PaymentChannel,
  Product,
  PurchaseRecord,
  SaleRecord,
  PendingRow,
} from '@/types/domain';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

export type ActiveSheet =
  | { type: 'none' }
  | { type: 'sale'; editSale?: SaleRecord | null; returnTo?: ActiveSheet }
  | { type: 'purchase'; editPurchase?: PurchaseRecord | null; returnTo?: ActiveSheet }
  | {
      type: 'due';
      partyId?: string | null;
      defaultEntryType?: RecordDueEntryInput['entryType'];
      editDue?: DueTransaction | null;
      returnTo?: ActiveSheet;
    }
  | { type: 'expense'; editExpense?: ExpenseRecord | null; returnTo?: ActiveSheet }
  | { type: 'product'; editProduct?: Product | null }
  | { type: 'stock_adjust'; product: Product }
  | { type: 'stock_history'; product: Product }
  | { type: 'party'; defaultRole?: PartyRole; editParty?: Party | null }
  | { type: 'quick_add' }
  | { type: 'sync_status' }
  | { type: 'more' }
  | {
      type: 'transaction_detail';
      sourceType: 'sale' | 'purchase' | 'due_transaction' | 'expense';
      sourceId: string;
    };

interface JomarkhataContextValue {
  data: AppDataSnapshot | null;
  isLoading: boolean;
  /** S3 startup phase: welcome (no shop yet), legacy_choice (older build's data), ready. */
  phase: StartupPhase;
  /** Which database is active: the owner's real khata, or the separate demo khata. */
  mode: DbMode;
  /** navigator.storage.persist() result: true = the browser won't evict data under storage pressure. */
  storagePersisted: boolean | null;
  /** `local` = guest / test mode (this phone only); `authenticated` = real backend session. */
  auth: AuthState;
  /** Call after a successful provider sign-in: caches the session on the phone. */
  completeSignIn: (state: AuthState) => Promise<void>;
  /** Firebase sign-out + forget the cached session. The khata on this phone is kept, but the app
   *  is locked behind the login screen again (guest mode must be chosen again). */
  signOut: () => Promise<void>;
  /** The user chose guest / test mode on the login screen. */
  guestMode: boolean;
  chooseGuest: () => Promise<void>;
  /** Session + guest flag have been read (until then the shell shows nothing, no flash). */
  authReady: boolean;
  /** Signed in, but the khata on this device is another login's: the shell asks which one to open. */
  otherKhata: boolean;
  /** S10 access policy (7-day grace → read-only). Local mode is always full. */
  access: AccessDecision;
  error: string | null;
  currentBalances: CurrentBalancesSummary;
  activeRoute: AppRoute;
  selectedPartyId: string | null;
  activeSheet: ActiveSheet;
  toasts: ToastMessage[];
  navigate: (route: AppRoute, options?: { partyId?: string | null }) => void;
  setSelectedPartyId: (partyId: string | null) => void;
  openSheet: (sheet: ActiveSheet) => void;
  /** Close the open sheet; asks first when the form has unsaved input. */
  closeSheet: () => void;
  /** Close without asking (used by the discard confirmation). */
  forceCloseSheet: () => void;
  discardPrompt: boolean;
  cancelDiscard: () => void;
  /** Go back one step (sheet, then party, then previous screen), like the Android back button. */
  goBack: () => void;
  showToast: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  refresh: () => Promise<void>;
  actions: {
    updateBusinessProfile: (updates: {
      shopName: string;
      ownerName: string;
      phone: string;
      address: string;
      businessType: string;
      openingBalances: ChannelOpeningBalances;
      defaultLowStockThreshold: number;
    }) => Promise<void>;
    createParty: (input: {
      name: string;
      phone: string;
      address?: string;
      role: PartyRole;
      openingDue?: number;
      openingDirection?: 'receivable' | 'payable';
    }) => Promise<Party>;
    updateParty: (
      partyId: string,
      updates: { name: string; phone: string; address?: string; dueReminderDate?: string | null }
    ) => Promise<void>;
    deleteParty: (partyId: string) => Promise<void>;
    setPartyDueReminder: (partyId: string, dueReminderDate: string | null) => Promise<void>;
    createProduct: (input: {
      name: string;
      category: string;
      unit: string;
      purchasePrice: number;
      sellingPrice: number;
      stockQty: number;
      lowStockThreshold: number;
    }) => Promise<Product>;
    updateProduct: (
      productId: string,
      updates: {
        name: string;
        category: string;
        unit: string;
        purchasePrice: number;
        sellingPrice: number;
        lowStockThreshold: number;
      }
    ) => Promise<void>;
    adjustProductStock: (productId: string, deltaQty: number, note?: string, date?: string) => Promise<void>;
    recordStockTransfer: (input: TransferStockInput) => Promise<void>;
    adjustOpeningBalance: (channel: PaymentChannel, actual: number, note?: string) => Promise<number>;
    createSale: (input: CreateSaleInput) => Promise<SaleRecord>;
    editSale: (saleId: string, input: CreateSaleInput, reason?: string) => Promise<SaleRecord>;
    voidSale: (saleId: string, reason?: string) => Promise<void>;
    createPurchase: (input: CreatePurchaseInput) => Promise<PurchaseRecord>;
    editPurchase: (purchaseId: string, input: CreatePurchaseInput, reason?: string) => Promise<PurchaseRecord>;
    voidPurchase: (purchaseId: string, reason?: string) => Promise<void>;
    recordDueEntry: (input: RecordDueEntryInput) => Promise<DueTransaction>;
    recordInstantDue: (input: { kind: 'gave' | 'got'; amount: number; note?: string }) => Promise<void>;
    editDueEntry: (
      dueId: string,
      updates: { amount: number; paymentMethod?: RecordDueEntryInput['paymentMethod']; note?: string; date?: string },
      reason?: string
    ) => Promise<void>;
    voidDueEntry: (dueId: string, reason?: string) => Promise<void>;
    createExpense: (input: CreateExpenseInput) => Promise<ExpenseRecord>;
    editExpense: (expenseId: string, input: CreateExpenseInput, reason?: string) => Promise<void>;
    voidExpense: (expenseId: string, reason?: string) => Promise<void>;
    resetDemoData: () => Promise<void>;
    exportBackupJson: (password?: string) => Promise<string>;
    /** Backup file for the cloud copy (does not count as a file backup / change appMeta). */
    buildCloudBackupJson: () => Promise<string>;
    inspectBackup: (text: string, password?: string) => Promise<BackupPreview>;
    restoreBackup: (text: string, password?: string) => Promise<void>;
    /** Auto pull (multi-device step 1): newer online copy replaces this khata. Stays on the same screen. */
    /**
     * Replace this phone's khata with an online copy (safety copy kept). `message` overrides the
     * toast. `unchangedSince` (auto pull): refuse with PhoneChangedError if anything was written since.
     */
    applyNewerCloudCopy: (text: string, opts?: { message?: string; unchangedSince?: number; quiet?: boolean }) => Promise<void>;
    /**
     * Efficient sync (EFFICIENT_SYNC_PLAN 2ঘ): one round of `deltaSync` for the real khata (bring in
     * other devices' pieces, send this device's changed rows, daily full copy). `busy()` = a form is
     * open: nothing is written under the owner's hands (→ `changed_meanwhile`, tried again later).
     * Throws when offline / the server fails (remembered for Settings).
     */
    syncOnline: (opts?: { busy?: () => boolean }) => Promise<DeltaSummary>;
    clearKhata: () => Promise<void>;
    getLastBackupAt: () => Promise<string | null>;
    getSyncStatus: () => Promise<{ count: number; items: PendingRow[] }>;
    getRecordSyncState: (entityId: string) => Promise<'local' | 'synced' | 'needs_review'>;
    getSafetyCopy: () => Promise<{ reason: string; createdAt: string; json: string } | null>;
    createShop: (input: NewShopInput) => Promise<void>;
    keepLegacyAsMine: () => Promise<void>;
    moveLegacyToDemo: () => Promise<void>;
    enterDemo: () => Promise<void>;
    exitDemo: () => Promise<void>;
  };
}

const JomarkhataContext = createContext<JomarkhataContextValue | null>(null);

interface HistoryEntry {
  jk?: boolean;
  /** The first entry of the session: back from here leaves the app. */
  root?: boolean;
  route?: AppRoute;
  partyId?: string | null;
  sheet?: boolean;
}

/**
 * Next.js's App Router reloads the page on popstate when an entry lacks its `__NA` marker, so
 * every entry we write keeps Next's own keys (copied from the current entry).
 */
function withNextState(entry: HistoryEntry): HistoryEntry & Record<string, unknown> {
  const cur = (window.history.state ?? {}) as Record<string, unknown>;
  const keep: Record<string, unknown> = {};
  for (const k of ['__NA', '__PRIVATE_NEXTJS_INTERNALS_TREE']) if (k in cur) keep[k] = cur[k];
  return { ...keep, ...entry };
}
const pushEntry = (entry: HistoryEntry) => window.history.pushState(withNextState(entry), '');
const replaceEntry = (entry: HistoryEntry) => window.history.replaceState(withNextState(entry), '');

const currentEntry = (): HistoryEntry =>
  (typeof window !== 'undefined' ? (window.history.state as HistoryEntry | null) : null) ?? {};

const EMPTY_BALANCES: CurrentBalancesSummary = {
  channelBalances: { cash: 0, bkash: 0, nagad: 0, bank: 0 },
  cashInHand: 0,
  digitalAndBankTotal: 0,
  totalLiquidBalance: 0,
  totalReceivables: 0,
  totalPayables: 0,
  netDuePosition: 0,
  totalStockQty: 0,
  totalStockValue: 0,
  lowStockCount: 0,
};

export function JomarkhataProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppDataSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [phase, setPhase] = useState<StartupPhase>('welcome');
  const [mode, setMode] = useState<DbMode>('real');
  const [storagePersisted, setStoragePersisted] = useState<boolean | null>(null);
  const [access, setAccess] = useState<AccessDecision>(() => decideAccess(null));
  const [auth, setAuth] = useState<AuthState>(LOCAL_AUTH);
  const [guestMode, setGuestModeState] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  // Cached session first (works offline), then a quiet online refresh.
  useEffect(() => {
    let alive = true;
    void (async () => {
      const [cached, guest] = await Promise.all([
        // one more try: a phone that is slow to open its storage must not look signed out
        jomarkhataService.getSession().catch(() => new Promise((r) => setTimeout(r, 400)).then(() => jomarkhataService.getSession())).catch(() => null),
        jomarkhataService.getGuestMode().catch(() => false),
      ]);
      if (!alive) return;
      setGuestModeState(guest);
      // the online copy's base belongs to one account (FE-1 Q5): tell it who is signed in
      if (cached) {
        setCloudAccount(cached.accountId || cached.email, 'restored');
        setAuth(authFromSession(cached));
        rememberLogin(cached.email);
      }
      setAuthReady(true);
      if (!cached) return;
      const fresh = await refreshSession();
      if (!alive) return;
      if (fresh === 'blocked') {
        const blocked = { ...cached, blocked: true };
        await jomarkhataService.saveSession(blocked).catch(() => {});
        setAuth(authFromSession(blocked));
        return;
      }
      if (!fresh || fresh.status !== 'authenticated') return;
      await jomarkhataService.saveSession(fresh.user).catch(() => {});
      // The server may know this login as another account (another server or database): the khata on
      // this phone then belongs to the old one and is asked about, never joined into the new one.
      if (fresh.user.accountId) setCloudAccount(fresh.user.accountId, 'signin');
      setAuth(fresh);
    })();
    return () => {
      alive = false;
    };
  }, []);
  const completeSignIn = useCallback(async (state: AuthState) => {
    if (state.status !== 'authenticated') return;
    await jomarkhataService.saveSession(state.user);
    setCloudAccount(state.user.accountId || state.user.email, 'signin');
    rememberLogin(state.user.email);
    setAuth(state);
  }, []);
  const signOut = useCallback(async () => {
    await authProvider.signOut().catch(() => {});
    await jomarkhataService.saveSession(null);
    setCloudAccount(null);
    await jomarkhataService.setGuestMode(false);
    setGuestModeState(false);
    setAuth(LOCAL_AUTH);
  }, []);
  const chooseGuest = useCallback(async () => {
    await jomarkhataService.setGuestMode(true);
    setGuestModeState(true);
  }, []);
  /** This device's khata belongs to another login than the one signed in now. */
  const [baseTick, setBaseTick] = useState(0);
  useEffect(() => {
    const on = () => setBaseTick((n) => n + 1);
    window.addEventListener(CLOUD_BASE_EVENT, on);
    return () => window.removeEventListener(CLOUD_BASE_EVENT, on);
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- both say "read the stored owner again"
  const otherKhata = useMemo(() => auth.status === 'authenticated' && khataFromOtherAccount(), [auth, baseTick]);
  // signed in → keep the shop's name / owner / phone on the server (for the admin panel's search)
  const profileKey = data?.businessProfile ? `${data.businessProfile.shopName}|${data.businessProfile.ownerName}|${data.businessProfile.phone}` : '';
  useEffect(() => {
    // never another login's shop name on this account
    if (auth.status !== 'authenticated' || !profileKey || mode !== 'real' || otherKhata) return;
    const [shopName, ownerName, phone] = profileKey.split('|');
    void syncShopProfile({ shopName, ownerName, phone });
  }, [auth.status, profileKey, mode, otherKhata]);
  const accessRef = useRef(access);
  useEffect(() => {
    accessRef.current = access; // read by write guards outside render
  }, [access]);
  useEffect(() => {
    let alive = true;
    void (async () => {
      let sub: CachedSubscription | null = null;
      try {
        sub = await jomarkhataService.getCachedSubscription();
      } catch {
        sub = null;
      }
      // Development-only override to test the banners and the read-only guard (never in production).
      if (process.env.NODE_ENV === 'development') {
        const o = window.localStorage.getItem('jk_dev_access');
        if (o === 'grace' || o === 'read_only') {
          const days = o === 'grace' ? 2 : 10;
          sub = { status: 'expired', expiresAt: new Date(Date.now() - days * DAY_MS).toISOString(), serverTime: new Date().toISOString() };
        }
      }
      // blocked by the owner: view and back up only, like an expired subscription
      if (alive) setAccess(auth.status === 'authenticated' && auth.user.blocked ? { level: 'read_only', canWrite: false, reason: 'blocked' } : decideAccess(sub));
    })();
    return () => {
      alive = false;
    };
  }, [phase, auth]);
  useEffect(() => {
    // Ask the browser to keep IndexedDB even when the phone is low on space (plan 7.1).
    const st = typeof navigator !== 'undefined' ? navigator.storage : undefined;
    if (!st?.persist) return;
    st.persisted()
      .then((already) => (already ? true : st.persist()))
      .then(setStoragePersisted)
      .catch(() => setStoragePersisted(false));
  }, []);
  const [error, setError] = useState<string | null>(null);
  const applyStartup = useCallback((st: StartupState) => {
    setPhase(st.phase);
    setMode(st.mode);
    setData(st.snapshot);
    setError(null);
  }, []);
  const [activeRoute, setActiveRoute] = useState<AppRoute>('dashboard');
  const [selectedPartyId, setSelectedPartyIdState] = useState<string | null>(null);
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>({ type: 'none' });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [discardPrompt, setDiscardPrompt] = useState(false);

  // ---- S2: history / Android back integration ----
  // Screens and sheets are React state, not URLs. Each screen change or opened sheet pushes one
  // history entry (tagged `jk`), so the hardware back button closes the sheet, leaves the party,
  // then returns to the previous screen.
  const sheetDirtyRef = useRef(false);
  const activeSheetRef = useRef<ActiveSheet>({ type: 'none' });
  const screenRef = useRef<{ route: AppRoute; partyId: string | null }>({ route: 'dashboard', partyId: null });
  useEffect(() => {
    activeSheetRef.current = activeSheet;
    screenRef.current = { route: activeRoute, partyId: selectedPartyId };
  });

  useEffect(() => {
    // Wait one tick so Next.js has written its own history entry first, then tag it.
    const tagRoot = window.setTimeout(
      () => replaceEntry({ jk: true, root: true, route: 'dashboard', partyId: null, sheet: false }),
      0
    );
    const onPop = (e: PopStateEvent) => {
      const st = (e.state ?? {}) as HistoryEntry;
      if (activeSheetRef.current.type !== 'none' && !st.sheet) {
        if (sheetDirtyRef.current) {
          // Keep the sheet: put its entry back and ask first.
          pushEntry({ jk: true, ...screenRef.current, sheet: true });
          setDiscardPrompt(true);
          return;
        }
        activeSheetRef.current = { type: 'none' };
        setActiveSheet({ type: 'none' });
      }
      if (st.jk) {
        screenRef.current = { route: st.route ?? 'dashboard', partyId: st.partyId ?? null };
        setActiveRoute(st.route ?? 'dashboard');
        setSelectedPartyIdState(st.partyId ?? null);
      }
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.clearTimeout(tagRoot);
      window.removeEventListener('popstate', onPop);
    };
  }, []);

  const markDirty = useCallback(() => {
    if (activeSheetRef.current.type !== 'none') sheetDirtyRef.current = true;
  }, []);
  const sheetGuard = useMemo(() => ({ markDirty }), [markDirty]);

  const showToast = useCallback((text: string, type: ToastMessage['type'] = 'success') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refresh = useCallback(async () => {
    try {
      // AP-8: re-read only what the save changed (falls back to a full read when needed).
      const snap = await timed('loadChanges', () => jomarkhataService.loadChanges());
      setData(snap);
      setError(null);
      // Every successful action reloads data, so the open form's input has been saved.
      sheetDirtyRef.current = false;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ডেটা লোড করতে সমস্যা হয়েছে।');
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const st = await jomarkhataService.bootstrap(); // read-only: never seeds or deletes
        if (active) applyStartup(st);
      } catch (err) {
        if (active) setError(toFriendlyError(err).message);
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [applyStartup]);

  const navigate = useCallback((route: AppRoute, options?: { partyId?: string | null }) => {
    const partyId = options && 'partyId' in options ? options.partyId ?? null : null;
    const same = screenRef.current.route === route && screenRef.current.partyId === partyId;
    const entry: HistoryEntry = { jk: true, route, partyId, sheet: false };
    // Navigating from inside a sheet (e.g. the আরও menu) replaces the sheet's entry.
    if (currentEntry().sheet) replaceEntry(entry);
    else if (!same) pushEntry(entry);
    sheetDirtyRef.current = false;
    activeSheetRef.current = { type: 'none' };
    screenRef.current = { route, partyId };
    setActiveSheet({ type: 'none' });
    setActiveRoute(route);
    setSelectedPartyIdState(partyId);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const setSelectedPartyId = useCallback((partyId: string | null) => {
    if (partyId) {
      pushEntry({ jk: true, route: screenRef.current.route, partyId, sheet: false });
      screenRef.current = { ...screenRef.current, partyId };
      setSelectedPartyIdState(partyId);
    } else if (currentEntry().partyId) {
      window.history.back(); // popstate restores the list
    } else {
      setSelectedPartyIdState(null);
    }
  }, []);

  const openSheet = useCallback((sheet: ActiveSheet) => {
    if (activeSheetRef.current.type === 'none') {
      pushEntry({ jk: true, ...screenRef.current, sheet: true });
    }
    sheetDirtyRef.current = false;
    activeSheetRef.current = sheet;
    setActiveSheet(sheet);
  }, []);

  const forceCloseSheet = useCallback(() => {
    sheetDirtyRef.current = false;
    setDiscardPrompt(false);
    if (currentEntry().sheet) {
      window.history.back(); // popstate closes it
    } else {
      activeSheetRef.current = { type: 'none' };
      setActiveSheet({ type: 'none' });
    }
  }, []);

  const closeSheet = useCallback(() => {
    if (sheetDirtyRef.current) return setDiscardPrompt(true);
    // An edit opened from a detail sheet goes back to that detail (S7), keeping the same history entry.
    const back = (activeSheetRef.current as { returnTo?: ActiveSheet }).returnTo;
    if (back) {
      activeSheetRef.current = back;
      setActiveSheet(back);
      return;
    }
    forceCloseSheet();
  }, [forceCloseSheet]);

  const cancelDiscard = useCallback(() => setDiscardPrompt(false), []);

  const goBack = useCallback(() => {
    const entry = currentEntry();
    const atHome = screenRef.current.route === 'dashboard' && !screenRef.current.partyId;
    if (entry.jk && !atHome && !entry.root) window.history.back();
    else navigate('dashboard');
  }, [navigate]);

  const currentBalances = useMemo(() => {
    if (!data) return EMPTY_BALANCES;
    return computeCurrentBalances(
      data.businessProfile,
      data.parties,
      data.moneyMovements,
      data.products
    );
  }, [data]);

  /* eslint-disable react-hooks/refs -- the closures below read refs only when an action runs, never during render */
  const actions = useMemo(() => {
    const svc = jomarkhataService;
    /**
     * One save = service call → reload what changed → toast. `writes` marks it as changing the khata,
     * so the read-only guard blocks it (lib/actions.ts). `message` gets the result and the arguments.
     */
    const save = <A extends unknown[], R>(
      run: (...a: A) => Promise<R>,
      message: (result: R, ...a: A) => string,
      type?: ToastMessage['type']
    ) =>
      writes(async (...a: A) => {
        const result = await run(...a);
        await refresh();
        showToast(message(result, ...a), type);
        return result;
      });

    return {
      updateBusinessProfile: save(async (u: Parameters<typeof svc.updateBusinessProfile>[0]) => { await svc.updateBusinessProfile(u); }, () => 'দোকানের তথ্য সংরক্ষণ করা হয়েছে।'),
      createParty: save((input: Parameters<typeof svc.createParty>[0]) => svc.createParty(input), (p) => `${p.name} যোগ করা হয়েছে।`),
      updateParty: save(async (id: string, u: Parameters<typeof svc.updateParty>[1]) => { await svc.updateParty(id, u); }, () => 'তথ্য আপডেট করা হয়েছে।'),
      deleteParty: save(
        async (id: string) => {
          await svc.deleteParty(id);
          setSelectedPartyId(null);
        },
        () => 'মুছে ফেলা হয়েছে। পুরোনো হিসাবে নামটা থেকে যাবে।'
      ),
      setPartyDueReminder: save(
        async (id: string, date: string | null) => { await svc.setPartyDueReminder(id, date); },
        (_r, _id, date) => (date ? 'পরিশোধের তারিখ সেট করা হয়েছে।' : 'পরিশোধের তারিখ সরানো হয়েছে।')
      ),
      createProduct: save((input: Parameters<typeof svc.createProduct>[0]) => svc.createProduct(input), (p) => `${p.name} প্রোডাক্ট লিস্টে যোগ হয়েছে।`),
      updateProduct: save(async (id: string, u: Parameters<typeof svc.updateProduct>[1]) => { await svc.updateProduct(id, u); }, () => 'পণ্যের তথ্য আপডেট হয়েছে।'),
      adjustOpeningBalance: save(
        (channel: PaymentChannel, actual: number, note?: string) => svc.adjustOpeningBalance(channel, actual, note),
        (delta) => (delta === 0 ? 'হিসাব আগেই মিলে আছে।' : 'শুরুর হিসাব ঠিক করা হয়েছে। আজ থেকে এই অংক ধরে চলবে।')
      ),
      adjustProductStock: save(async (id: string, delta: number, note?: string, date?: string) => { await svc.adjustProductStock(id, delta, note, date); }, () => 'স্টক হালনাগাদ করা হয়েছে।'),
      recordStockTransfer: save(async (input: TransferStockInput) => { await svc.transferStock(input); }, () => 'পণ্য ট্রান্সফার সংরক্ষণ হয়েছে।'),
      createSale: save((input: CreateSaleInput) => svc.createSale(input), (s) => `বিক্রি ${s.invoiceNo} সংরক্ষণ হয়েছে।`),
      editSale: save((id: string, input: CreateSaleInput, reason?: string) => svc.editSale(id, input, reason), (s) => `বিক্রি ${s.invoiceNo} সংশোধন হয়েছে।`),
      voidSale: save(async (id: string, reason?: string) => { await svc.voidSale(id, reason); }, () => 'বিক্রি বাতিল করা হয়েছে এবং ব্যালেন্স সমন্বয় হয়েছে।', 'info'),
      createPurchase: save((input: CreatePurchaseInput) => svc.createPurchase(input), (p) => `ক্রয় ${p.billNo} সংরক্ষণ হয়েছে।`),
      editPurchase: save((id: string, input: CreatePurchaseInput, reason?: string) => svc.editPurchase(id, input, reason), (p) => `ক্রয় ${p.billNo} সংশোধন হয়েছে।`),
      voidPurchase: save(async (id: string, reason?: string) => { await svc.voidPurchase(id, reason); }, () => 'ক্রয় বাতিল করা হয়েছে এবং হিসাব সমন্বয় হয়েছে।', 'info'),
      recordInstantDue: save(
        async (input: { kind: 'gave' | 'got'; amount: number; note?: string }) => { await svc.recordInstantDue(input); },
        (_r, input) => (input.kind === 'gave' ? 'ইনস্ট্যান্ট বাকি লেখা হয়েছে।' : 'টাকা পাওয়া লেখা হয়েছে।')
      ),
      recordDueEntry: save((input: RecordDueEntryInput) => svc.recordDueEntry(input), () => 'বাকি লেনদেন সংরক্ষণ হয়েছে।'),
      editDueEntry: save(
        async (
          id: string,
          u: { amount: number; paymentMethod?: RecordDueEntryInput['paymentMethod']; note?: string; date?: string },
          reason?: string
        ) => { await svc.editDueEntry(id, u, reason); },
        () => 'বাকি লেনদেন সংশোধন হয়েছে।'
      ),
      voidDueEntry: save(async (id: string, reason?: string) => { await svc.voidDueEntry(id, reason); }, () => 'বাকি লেনদেন বাতিল করা হয়েছে এবং ব্যালেন্স সমন্বয় হয়েছে।', 'info'),
      createExpense: save((input: CreateExpenseInput) => svc.createExpense(input), () => 'খরচ সংরক্ষণ হয়েছে।'),
      editExpense: save(async (id: string, input: CreateExpenseInput, reason?: string) => { await svc.editExpense(id, input, reason); }, () => 'খরচ সংশোধন হয়েছে।'),
      voidExpense: save(async (id: string, reason?: string) => { await svc.voidExpense(id, reason); }, () => 'খরচ বাতিল করা হয়েছে এবং ব্যালেন্স ফেরত এসেছে।', 'info'),

      // Writes that replace the whole screen state instead of a simple reload.
      createShop: writes(async (input: NewShopInput) => {
        const snap = await svc.createShop(input);
        khataWasReset(); // a brand-new khata: replaces this account's online khata (never joined with it)
        applyStartup({ phase: 'ready', mode: 'real', snapshot: snap });
        showToast(`${snap.businessProfile.shopName}-এর খাতা শুরু হলো।`);
      }),
      restoreBackup: writes(async (text: string, password?: string) => {
        const snap = await svc.restoreBackup(text, password);
        applyStartup({ phase: 'ready', mode: 'real', snapshot: snap });
        setActiveRoute('dashboard');
        showToast(`ব্যাকআপ থেকে “${snap.businessProfile.shopName}”-এর খাতা ফিরিয়ে আনা হয়েছে।`);
      }),
      // Not `writes()`: receiving a newer copy from another device must work even when read-only.
      applyNewerCloudCopy: async (text: string, opts: { message?: string; unchangedSince?: number; quiet?: boolean } = {}) => {
        const snap = await svc.restoreBackup(text, undefined, { unchangedSince: opts.unchangedSince });
        applyStartup({ phase: 'ready', mode: 'real', snapshot: snap });
        // quiet: a join of two devices' entries (ADR 0001): the owner just sees one khata, no message
        if (!opts.quiet) showToast(opts.message ?? 'অন্য ডিভাইসে করা নতুন হিসাব এই ফোনে আনা হয়েছে।', 'info');
      },
      // Not `writes()`: entries from other devices must arrive even when read-only.
      syncOnline: async (opts: { busy?: () => boolean } = {}) => {
        const busy = opts.busy ?? (() => false);
        const formOpen = () => Object.assign(new Error('form open'), { name: 'PhoneChangedError' });
        try {
          return await deltaSync({
            readLocal: () => svc.readKhataForSync(),
            readPending: () => svc.readPendingRows(),
            clearPending: (sent) => svc.clearPendingRows(sent),
            applyRows: async (change, unchangedSince) => {
              if (busy()) throw formOpen();
              setData(await svc.applyRowChange(change, unchangedSince));
            },
            applyFull: async (text, unchangedSince) => {
              if (busy()) throw formOpen();
              const snap = await svc.restoreBackup(text, undefined, { unchangedSince, keepPending: true });
              applyStartup({ phase: 'ready', mode: 'real', snapshot: snap });
            },
            writeCount: khataWriteCount,
          });
        } catch (err) {
          noteCloudError(err);
          throw err;
        }
      },
      clearKhata: writes(async () => {
        const snap = await svc.clearKhata();
        khataWasReset(); // cleared on purpose: the old entries must not come back from online
        setData(snap);
        showToast('খাতা খালি করা হয়েছে। আগের হিসাবের একটি কপি এই ফোনে রাখা আছে।', 'info');
      }),

      // Not blocked while read-only (onboarding, demo khata, backups, reading).
      keepLegacyAsMine: async () => {
        const snap = await svc.keepLegacyAsMine();
        applyStartup({ phase: 'ready', mode: 'real', snapshot: snap });
        showToast('এই হিসাব আপনার দোকানের খাতা হিসেবে রাখা হলো।');
      },
      moveLegacyToDemo: async () => {
        await svc.moveLegacyToDemo();
        applyStartup({ phase: 'welcome', mode: 'real', snapshot: null });
        showToast('আগের হিসাব ডেমো খাতায় সরানো হয়েছে। এবার আপনার খাতা শুরু করুন।', 'info');
      },
      enterDemo: async () => {
        const snap = await svc.enterDemo();
        applyStartup({ phase: 'ready', mode: 'demo', snapshot: snap });
        setActiveRoute('dashboard');
        showToast('ডেমো খাতা খোলা হয়েছে। এখানের কিছুই আপনার আসল খাতায় যাবে না।', 'info');
      },
      exitDemo: async () => {
        const st = await svc.exitDemo();
        applyStartup(st);
        setActiveRoute('dashboard');
        setSelectedPartyIdState(null);
      },
      resetDemoData: async () => {
        const fresh = await svc.resetDemoData();
        setData(fresh);
        setSelectedPartyIdState(null);
        setActiveRoute('dashboard');
        showToast('ডেমো ডেটা পুনরায় রিসেট করা হয়েছে।', 'info');
      },
      exportBackupJson: async (password?: string) => svc.exportBackupJson(password),
      buildCloudBackupJson: () => svc.buildCloudBackupJson(),
      inspectBackup: async (text: string, password?: string) => svc.inspectBackup(text, password),
      getLastBackupAt: () => svc.getLastBackupAt(),
      getSyncStatus: () => svc.getSyncStatus(),
      // not online yet → "ফোনে সংরক্ষিত"; otherwise online once this device syncs with an account
      getRecordSyncState: async (entityId: string) => ((await svc.isRecordPending(entityId)) || !syncState() ? 'local' : 'synced'),
      getSafetyCopy: () => svc.getSafetyCopy(),
    };
  }, [refresh, showToast, applyStartup, setSelectedPartyId]);

  const safeActions = useMemo(
    () =>
      guardActions(actions, {
        // read when the owner taps, not during render
        canWrite: () => accessRef.current.canWrite,
        readOnlyMessage: READ_ONLY_MESSAGE,
        around: (name, run) => timed(`action ${name}`, run),
        toError: toFriendlyError,
      }),
    [actions]
  );
  /* eslint-enable react-hooks/refs */

  const value = useMemo<JomarkhataContextValue>(
    () => ({
      data,
      isLoading,
      phase,
      mode,
      error,
      currentBalances,
      activeRoute,
      selectedPartyId,
      activeSheet,
      toasts,
      navigate,
      setSelectedPartyId,
      openSheet,
      closeSheet,
      forceCloseSheet,
      discardPrompt,
      cancelDiscard,
      goBack,
      showToast,
      dismissToast,
      refresh,
      actions: safeActions,
      storagePersisted,
      auth,
      completeSignIn,
      signOut,
      guestMode,
      chooseGuest,
      authReady,
      otherKhata,
      access,
    }),
    [
      auth,
      completeSignIn,
      signOut,
      guestMode,
      chooseGuest,
      authReady,
      otherKhata,
      access,
      storagePersisted,
      safeActions,
      phase,
      mode,
      forceCloseSheet,
      discardPrompt,
      cancelDiscard,
      goBack,
      setSelectedPartyId,
      data,
      isLoading,
      error,
      currentBalances,
      activeRoute,
      selectedPartyId,
      activeSheet,
      toasts,
      navigate,
      openSheet,
      closeSheet,
      showToast,
      dismissToast,
      refresh,
    ]
  );

  return (
    <JomarkhataContext.Provider value={value}>
      <SheetGuardContext.Provider value={sheetGuard}>{children}</SheetGuardContext.Provider>
    </JomarkhataContext.Provider>
  );
}

export function useJomarkhata() {
  const ctx = useContext(JomarkhataContext);
  if (!ctx) throw new Error('useJomarkhata must be used within JomarkhataProvider');
  return ctx;
}
