# CODEMAP: read this first

A compact map of the project for anyone (human or tool) starting work. Kept up to date with every step. Details are in [ARCHITECTURE.md](../ARCHITECTURE.md); progress is in [DEVELOPMENT_STATUS.md](../DEVELOPMENT_STATUS.md).

## What it is
- **Product:** জমারখাতা, an offline-first, Bengali-first bookkeeping PWA for small Bangladeshi shops.
- **Stack:** Next.js 16 App Router, React 19, Tailwind 4, Dexie (IndexedDB), Vitest.
- **Frontend only.** There's no backend yet: no login, sync or server. A separate `jomarKhata-be` repo comes later (Express + MongoDB; Firebase for auth only).

## Routes
| URL | File | What |
|---|---|---|
| `/` | `app/page.tsx` → `components/landing/` | Public landing page. Static, never opens the DB. Redirects to `/app` when it runs as an installed app. |
| `/app` | `app/app/layout.tsx` (provider) + `app/app/page.tsx` → `AppShell` | The app. **There is one Next route. Screens are state, not URLs:** `activeRoute` in context, with values `dashboard | sales | purchases | dues | ledger | cash | stock | reports | settings`. |
| `/manifest.webmanifest` | `app/manifest.ts` | The PWA manifest. `start_url /app`, `id /`. |
| `/sw.js` | `public/sw.js` | Offline app shell. **Bump `VERSION` when any file in `/icons` or `/brand` changes.** |

## Navigation (S2)
- **Mobile bottom bar:** হোম · বাকি · [+] · লেনদেন · আরও. "+" opens the `quick_add` sheet and "আরও" opens the `more` sheet (`components/layout/NavSheets.tsx`). Titles and আরও items live in `components/layout/navigation.ts`.
- **"▶ ভিডিও" chip:** the top bar shows `VideoHelpChip` (`components/support/TutorialVideos.tsx`) for the page's video. Page → place in `lib/videoPlaces.ts` (`placeForRoute`); the place is set per video in admin settings. Hidden offline / when unset.
- **Back button:** `navigate`, `setSelectedPartyId` and `openSheet` push history entries; `popstate` in the context restores them. **Always write history through `pushEntry` / `replaceEntry`**, which keep Next's `__NA` key. Without it, Next reloads the page on back.
- **Unsaved-input guard:** `ModalSheet` marks the sheet dirty on input. Use `closeSheet()` (asks first) or `forceCloseSheet()`. A successful action calls `refresh()`, which clears dirty.

## Startup & databases (S3)
- **Two IndexedDB databases:** `jomarkhata_db` (the real khata, plus `appMeta`) and `jomarkhata_demo` (demo only). `db/jomarkhataDb.ts` provides `getJomarkhataDb()`, which returns the active one, plus `getRealDb()`, `getDemoDb()` and `setActiveDbMode()`.
- **Schema is v5** (v1 tables + `appMeta` + outbox indexes + `pendingRows`; v5 empties the old `syncQueue`). Locked by tests. `pendingRows` is device state, not the khata: never in a backup file or `dumpAllTables`.
- **`jomarkhataService.bootstrap()` is read-only** and returns a phase:
  - `welcome` (no shop) → `WelcomeScreen` → `AuthScreen` → `FindKhata` → home, or `ShopSetupScreen` (3 steps) → `createShop`. All in `OnboardingFrame` (glass card)
  - `legacy_choice` (an older build's data, no `workspace` meta) → `LegacyChoiceScreen` → `keepLegacyAsMine` or `moveLegacyToDemo`
  - `ready`
- **Demo:** `enterDemo` / `exitDemo`; `resetDemoData` works only in demo mode.

## Weekly "keep a copy" bar (efficient sync step 4, 05/12)
- Home screen `components/support/CopyReminder.tsx` (replaces the S8 download-only bar): "খাতার কপি WhatsApp বা Drive-এ রাখুন" when there are entries and no file copy for 7 days (`showCopyReminder`, `lib/backup-reminder.ts`; date = `appMeta.lastBackupAt`). "রাখুন" → `exportBackupJson` → `shareOrDownload` (`lib/shareFile.ts`: Web Share with the file, else download; closing the sheet = cancelled). ✕ "এখন না" hides it 7 days (`jk_copy_reminder_snooze`). Extra safety only. Tests: `tests/copy-reminder.test.ts`.
- Home top `components/support/SyncNowBar.tsx`: shown while `pendingSyncCount > 0` (signed in, real khata). "অনলাইনে রাখুন" fires `SYNC_NOW_EVENT`; `CloudBackupRunner` runs one urgent round (no gap, its busy guard) and fires `SYNC_DONE_EVENT`. Hides once rows are sent (count refreshes on `pendingRows` change).

## "আগের হিসাব" — earlier copies (FE-1 Q15, efficient sync step 3, 04/12)
- **BE keeps them** (`routes/copies.ts`, `KhataCopy`): the online copy of an earlier Dhaka day (`day`, when a new day's first full copy arrives), the khata just before every reset (`reset`, with its pieces) and before an admin bring-back (`admin`). Newest 7; the old single `previous` moved in.
- **Settings → ব্যাকআপ (owner 06/12/2026: three clear buttons, little text) → `components/settings/BackupSection.tsx`:** `CloudBackupBox` = one status line "শেষ সিঙ্ক: …" + green **এখন সিঙ্ক করুন** (asks হ্যাঁ / না, then `actions.syncOnline()`); **ফোনে নামান** → **PDF খাতা** (`lib/khataPdf.ts` `khataPdfHtml` → `printHtml`, made on the phone, nothing online) / **খাতার ফাইল** (JSON, `backupFileName` = `jomarkhata-<shop>-dd-MM-yyyy_HH-mm.json`); **ফেরত আনুন** → `RestoreFlow` + `EarlierCopies`. Under "আরও": `CloudAutoToggle` (auto sync on/off), password, last file time, safety copy. The red "খাতা খালি করুন" stays at the bottom of Settings (`part="danger"`).
- **Whole-khata PDF → `lib/khataPdf.ts`:** sections সারসংক্ষেপ · বাকির খাতা · বিক্রি · কেনা · খরচ · বাকি ও আদায় · পণ্য ও স্টক, each a coloured table (`print-color-adjust: exact`), oldest first, active rows only, dd/MM/yyyy · HH:mm; `<title>` = file name with date + time. Also from an earlier copy ("PDF খাতা দেখুন", `copyAt` = its time). Tests: `tests/khata-pdf.test.ts`.
- **Settings → `components/settings/EarlierCopies.tsx`** (inside `BackupSection`, signed in only): list (date · reason · KB · entries) → tap → `KhataCompare` → হ্যাঁ / না. Yes = `syncOnline()` first (unsent entries up, so the replaced khata is kept whole = undo), `applyNewerCloudCopy(text)` (safety copy), `khataWasReset()`, background round (reset epoch → every device). No "ব্যাকআপ"/"অনলাইন" words (tested).
- **`lib/earlierCopies.ts`:** `listEarlierCopies`, `downloadEarlierCopy(id)` = full copy + its pieces joined (`joinPiece`) → backup text. `copySizeLabel(size)` → "১২ KB". Server keeps the newest 2 (owner 06/12/2026; BE `KEEP_COPIES`).
- **New phone login → `components/onboarding/FindKhata.tsx`** (AppShell, phase `welcome` + signed in): `getCloudMeta` + `listEarlierCopies` → found: the owner chooses a copy → newest: `downloadCloudBackup` → `applyNewerCloudCopy(quiet)` → `markInSync` → `forgetSyncState` → background round, then the `KhataArrived` popup; earlier: `downloadEarlierCopy` → `khataWasReset`; nothing online: other email / file / new khata (`isNewAccount` → straight to `ShopSetupScreen`); error: retry only. Earlier copies: Settings → ব্যাকআপ. **Format guard:** `assertKnownFormat` / `KHATA_FORMAT` in `lib/backup.ts`.
- **Another email's khata on the device:** context `otherKhata` (`khataFromOtherAccount`) → AppShell shows `FindKhata` with `here`; "পরে করব" → `CloudBackupRunner` bar (`CloudChoice`).
- **Admin:** user page → "আগের হিসাব" (`EarlierCopiesAdmin` in `AdminUserDetail.tsx`) → "ফেরত দিন" (confirm) → `POST /admin/users/:accountId/copies/:id/restore` (server-side reset; the copy's pieces re-sent as new pieces; Telegram alert).
- Tests: `tests/earlier-copies.test.ts`; BE `tests/api.test.ts` ("earlier copies").

## Outbox = `pendingRows` (lighter outbox, 04/12)
- **Every ledger mutation marks its written rows + audit log rows in `pendingRows`** (`db/ledgerOutbox.ts`): `{key:'table/id', table, id, at}`, no row copy. `lib/deltaSync.ts` sends them and removes the marks. `pendingSyncCount` = marks without audit rows; "হিসাব কোথায় রাখা আছে" (`SyncStatusSheet`) lists them; a record shows "ফোনে সংরক্ষিত" while marked, "অনলাইনে সংরক্ষিত" after (and only once this device syncs with an account).
- **`syncQueue` (the old S9 outbox) is empty since Dexie v5** and never written; old file backups' outbox items are skipped on restore. The S9 engine (`lib/sync/`) was removed (never ran; replaced by efficient sync).

## Data flow (the one rule)
**UI → `useJomarkhata()` (`context/JomarkhataContext.tsx`) → `jomarkhataService` (`services/jomarkhataService.ts`) → Dexie (`db/jomarkhataDb.ts`).**
- **UI never writes to Dexie directly.**
- **Each service mutation is one `ledgerTransaction(db, tables, body)` (`db/ledgerOutbox.ts`).** The body writes the record, its linked rows (money movement, due transaction, stock movement, product, party) and an `auditLogs` row. Pending marks (`pendingRows`) are NOT written by hand: a DBCore middleware records every ledger / audit row written in that transaction and marks each one at the end. Never call `db.transaction` for a ledger mutation; restore/clear/seed/pulled rows deliberately bypass it. Guarded by `tests/outbox-coverage.test.ts`.
- **Online copy = `saveOnline` only (`lib/cloudBackup.ts`).** It carries `baseRevision` (the cloud revision this phone last saved/restored, `cloudBase()`); the backend answers 409 `cloud_newer` → `CloudConflictError` if another phone saved since. Restore from the cloud sets the base; file restore / clear / new shop reset it to null. The auto runner (`components/support/CloudBackupRunner.tsx`) uses `saveOnlineIfChanged` (skips when the backup checksum matches the last upload), keeps `AUTO_GAP_MS` (5 min) between uploads, saves at once when the app is hidden, and shows the "এখন রাখুন" bar via `cloudReminderDue` (1 day). **Auto pull (step 1):** on app open / back to front the runner calls `pullIfNewer` → `decidePull(cloud, base, phoneUnchangedSinceSync)`; `pull` only when online is newer and this phone's checksum still equals its last synced one (`SIG_KEY`); applies via `actions.applyNewerCloudCopy` (service `restoreBackup`, same screen) and `markInSync`. The replace passes `unchangedSince` = `khataWriteCount()` (`db/writeCounter.ts`, DBCore middleware counting every khata write) taken before the check; `restoreBackup` re-checks it first thing inside its transaction → `PhoneChangedError` → `both_changed` (plan 1ঘ: no entry written during the download is lost). `both_changed` does nothing (merge = step 2, `../docs/plans/MULTI_DEVICE_SYNC_PLAN.md`). Phone vs other copy: `khataStats` + `components/settings/KhataCompare.tsx`. **On a 409 — one khata everywhere (ADR `../docs/adr/0001-one-khata-merge-by-record.md`, owner 2026-12-04):** runner, logout and `CloudBackupBox` call `saveOnlineSafely(build, data, { join: joinDepsFrom(actions.applyNewerCloudCopy[, busy]) })`. Same account → `joinWithOnline`: download, `mergeKhata` (`lib/khataMerge.ts`: union by id; clash → void, revision, updatedAt, online; linked mm/due/stock rows follow their source's winner; recompute running balances, party balance, stock; renumber duplicate INV/BILL), apply quietly via restore with `unchangedSince` (→ `changed_meanwhile` if written meanwhile), `setCloudBase(onlineRev)`, upload (retry ×3). Pull `both_changed` → the runner saves at once (= join). Another account (`khataFromOtherAccount()`) → `ask` → `components/settings/CloudChoice.tsx` (bottom bar, ✕ for this session; settings) — the only place the owner chooses. Logout while asking → allowed with the Q9 note. **Per account:** `setCloudAccount(accountId, 'restored'|'signin')` from the context; `jk_cloud_account` says whose online copy `jk_cloud_base`/`jk_cloud_sig` belong to; `cloudBase()` is null for any other account. Old devices: base adopted on an opened session, unknown (`'?'`) on a fresh sign-in. Tests: `tests/online-copy-safety.test.ts`, `tests/khata-merge.test.ts`.
- **Efficient sync = what actually runs since 2ঘ (04/12).** The runner, Settings → "এখন রাখুন" and logout all call `actions.syncOnline({busy})` (context → `deltaSync` with the real service; `busy` = a form is open → `changed_meanwhile`, retried). The runner does a round on open / back to front (no gap) and ~20 s after a change (sends ≥ `AUTO_GAP_MS` apart; at once when hidden). `noteSyncRound` keeps "শেষ: …", the gap and the reminder bar; `noteCloudError` the Settings error. `CloudChoice` "এই ফোনের খাতা রাখুন" = `khataWasReset()` + round (reset epoch); "অনলাইনের খাতা আনুন" and RestoreFlow's cloud restore call `forgetSyncState()` + a background round (the full copy lacks pieces after `upto`). `restoreBackup` clears `pendingRows` unless `keepPending` (only another device's reset). The whole-copy helpers above (`saveOnlineSafely`, `pullIfNewer`, `joinWithOnline`) are no longer called by the app (kept with their tests; old app versions still use the same BE rules). **Needs BE 2খ (`8d1294c`) live before this FE reaches `main`.**
- **Efficient sync, step 2গ (`lib/deltaSync.ts`; plan `../docs/plans/EFFICIENT_SYNC_PLAN.md`):** `deltaSync(deps)` = one round: pull pieces → push pending rows → once a Dhaka day a full copy (`PUT /me/backup {upto, epoch}`). `pendingRows` (Dexie v4, `{key:'table/id', table, id, at}`) is written ONLY by `ledgerTransaction` (`db/ledgerOutbox.ts`, written rows + audit logs; fresh `at` each write). A piece = pending rows + linked closure (`buildPiece`: sourceId both ways, party, product) → `POST /me/changes`; `clearPendingRows(sent)` keeps rows whose `at` moved on. Pull: `GET /me/changes?after=seq&epoch=` → `joinPiece` (mergeKhata with the piece as a partial khata) → `diffKhata` → service `applyRowChange(change, unchangedSince)` (one transaction, PhoneChangedError if written meanwhile; not pending). 409 `epoch`: `reset` → `takeReset` (new full copy + only this device's pending rows on top); `legacy`/other → forget state → `joinFull` (full join, PUT if this device added rows). No state for the account (`jk_sync` = `{account, epoch, seq, upto, fullDay}`) → `joinFull`. `resetPending()` → full copy with `reset: true`. Another account's khata → `ask`. `cloudBackup.uploadFullCopy` carries `upto/epoch/reset`; `CloudConflictError` now has `code`/`body`. Tests: `tests/delta-sync.test.ts` (fake server with the BE 2খ rules, several devices), `tests/pending-rows.test.ts` (real DB).
- **Money math lives in `services/financeCalculator.ts`.** A sale/purchase total is `computeEntryTotals` (form preview and service save); view totals use `sumActive`, `expenseBreakdown`, `groupDueRowsByMonth`. A view or form must not add up money by itself.
- **Context actions (`context/JomarkhataContext.tsx`):** a save is `save(run, message)` = service call → `refresh()` → toast, marked as a write. Other writes use `writes(fn)`. `guardActions` (`lib/actions.ts`) blocks marked writes while read-only and makes every error friendly. Never decide "is this a write?" from an action's name. Pinned by `tests/action-runner.test.ts`.
- **After each action, the context refreshes and shows a toast.** The refresh is `loadChanges` (AP-8): it re-reads only the rows written since the last load and merges them in the same order a full read gives. It falls back to `loadAllData` after a range delete or clear, a khata switch, or a first load.
  - `db/changeTracker.ts`: a DBCore middleware that records written keys and never reads anything.
  - `lib/snapshot-merge.ts`: the merge.
  - Tables that a save didn't touch keep the same array.
  - Startup, restore, clear, demo and seed still use `loadAllData`.
- **Derived numbers** (balances, profit, period flows, ledger) are pure functions in `services/financeCalculator.ts`.
- **`moneyMovements` is the single source of truth for cash, bKash, Nagad and bank balances.** Party balance: positive = পাবো (customer owes us), negative = দিবো (we owe).
- **Voids are soft** (`status: 'voided'`) and reverse every linked row. Nothing financial is hard-deleted.

## Folders
| Path | Contents |
|---|---|
| `components/layout/AppShell.tsx` | Top bar, desktop sidebar, mobile bottom nav, sheet host |
| `components/views/*View.tsx` | One file per screen |
| `components/sheets/*` | Bottom-sheet forms: sale, purchase, due, expense, product, party, details. Sale + purchase start with `EntryModeCards` ("কীভাবে লিখবেন?": শুধু টাকা / পণ্য ধরে; `initialEntryMode` / `rememberEntryMode` per phone). Purchase can make a new product inline (stock 0, then auto-added to the cart). `ProductAndPartySheets.tsx` also has `StockAdjustSheet` (date + ready reasons) and `StockHistorySheet` (sheet type `stock_history`, opened from StockView "ইতিহাস") |
| `lib/stockHistory.ts` | One product's stock changes by date, newest first + totals (কেনা / বিক্রি / হাতে যোগ / বিক্রি ছাড়া বাদ), from `stockMovements`. Ready reasons `STOCK_REMOVE_REASONS` / `STOCK_ADD_REASONS` |
| `components/ui/*` | Shared primitives: Button, Card, `select.tsx` (Radix), `segmented.tsx` (Radix ToggleGroup), DateInput, AppIcon, FeatureIcon, ModalSheet, ConfirmDialog… |
| `components/ui/Presence.tsx` | Open / close animation (CSS only), keyboard focus and `inert` for every `ModalSheet` and `ConfirmDialog`. Don't add an animation library: `tests/startup-weight.test.ts` guards the start-up code |
| `components/landing/*` | Landing page |
| `components/onboarding/*` | Welcome screen + illustration |
| `lib/dues.ts` | Due Book helpers: দিচ্ছি/নিচ্ছি × টাকা/বাকি → entryType, `mainChoices(role)` (the 2 buttons the due form shows) / `otherChoices`, search normalisation, WhatsApp number, reminder text |
| `lib/instantDue.ts` | ইনস্ট্যান্ট বাকি: fixed-id built-in customer (`INSTANT_PARTY_ID`), `listableParties()` hides it from lists/pickers. Service: `recordInstantDue` (gave = quick sale on due, got = collection), `ensureInstantParty`. UI: card on DuesView + `components/sheets/InstantDueSheet.tsx` |
| `components/ui/PartyPicker.tsx` | Shared searchable party picker with inline add (due, sale and purchase forms) |
| `lib/backup.ts` | Backup file v2 (build/encrypt/parse/validate/integrity). The service does the DB side: `exportBackupJson`, `inspectBackup`, `restoreBackup`, `clearKhata` |
| `lib/errors.ts` | Plain-Bangla storage errors; every context action is wrapped with `toFriendlyError` |
| `lib/phone.ts` | BD mobile rule (normalize, validate, Bangla error) used by `PhoneInput` and the service |
| `lib/upload.ts` | The one upload function (ImageKit, root `/jomarkhata`); every upload goes through it |
| `lib/dailyReport.ts` | Day-by-day report rows → print-ready HTML (PDF via the phone) and CSV |
| `components/reports/OpeningCashCard.tsx` | Start-of-day balance per channel + "মেলান" (writes a `cash_adjustment` money movement) |
| `lib/format.ts` | Bengali digits, `formatTaka`, dates (`dd/MM/yyyy`), payment-channel labels |
| `types/domain.ts` | All domain types |
| `db/seedData.ts` | Demo data (tests and old demo khata only; Settings no longer offers a demo) |
| `public/icons/features/*.svg` | The owner's 19 colourful icons. Use `<AppIcon name=…>`; names are typed in `AppIcon.tsx`. |
| `public/brand/` | Logo mark and horizontal logo |
| `tests/` | See "Tests" below |

## Conventions (enforced by tests)
- **Colours:** tokens only (`app/globals.css` `@theme`). No raw hex in components. Use `text-primary-ink` for blue text (never `text-primary`) and `text-on-primary` on blue fills.
- **Controls:** no native `<select>` (use `SimpleSelect`) and no hand-made tab ternaries (use `SegmentedControl`).
- **Wording:** all user-facing domain words come from `lib/terms.ts`, our own wording (বাকি পাবেন / ফেরত দেবেন / বাকি আদায় / টাকা ফেরত / লেনদেন লিখুন). Never hard-code these words; use `T.*`. **Never reuse another khata app's labels or layout.** `tests/identity.test.ts` bans them.
- **Balance colours:** পাওনা = green (`text-success`), দেনা = red (`text-danger`).
- **Months:** use `MonthYearPicker` + `lib/months.ts` for any "which month" choice.
- **Help:** WhatsApp support appears only when `NEXT_PUBLIC_SUPPORT_WHATSAPP` is set (`lib/support.ts`).
- **Text:** minimum size `text-xs` (13px); no `text-[Npx]`.
- **Wording:**
  - Cash = **ক্যাশ**. **নগদ** = the Nagad wallet only.
  - The walk-in label "নগদ ক্রেতা" stays (AP-12 was rejected).
- **Dates:** displayed as `dd/MM/yyyy` in Bengali digits, stored as ISO. Date inputs have a left calendar icon.
- **Honesty:** no fake login, sync, cloud or prices. Anything a backend would do says so plainly.
- **Feature colour families:** green = sale/money-in, blue = purchase, orange = dues, red = expense/money-out, teal = supplier payment, indigo = stock, purple = parties, sky = reports, gold = cash, slate = settings.

- **Login:** `lib/auth-firebase.ts` (Firebase via dynamic import → `POST /auth/session` on jomarKhata-be) and `lib/api.ts`. The session is cached in `appMeta.session` (`jomarkhataService.getSession/saveSession`). Context exposes `auth`, `completeSignIn` and `signOut`. Guest / test mode = `auth.status === 'local'`. Backend: `../jomarKhata-be` (README there).
- **Lock:** `AppShell` shows ONLY `AuthScreen` when there is no session and no guest choice (`guestMode`, `appMeta.guestMode`; cleared by `signOut`). **Greeting:** `lib/greeting.ts` (per-phone choice).
- **Admin:** `app/admin/login` + `app/admin/(panel)/{dashboard,payments,orders,users,users/[accountId],settings}` (layout = `AdminShell` sidebar) + `components/admin/*` (online-only, SW-excluded, noindex). Calls the backend with `currentIdToken()`. Downloads: `components/admin/download.ts` (+ `DownloadButton`), reports JSON / users & payments CSV. Dashboard parts (`EndingSoon`, `RecentPayments`, `DaysLeftChip`, `ActivityCell` = "শেষ ব্যবহার") live in `AdminDashboard.tsx`. Grace (06/12/2026): `graceState(sub)` / `subPillStatus(sub)` in `AdminShell.tsx` use `GRACE_DAYS` from `lib/access-policy.ts` → pill "গ্রেস চলছে" + chip "গ্রেস · N দিন বাকি" while the shop can still write after its end date, then chip "লেখা বন্ধ" (tests/admin-grace.test.ts). User rows carry `activity` (online copy: savedAt, dataAt, entries); filter `inactive7`. User detail also has `devices` (last 5, `deviceLabel`), sent by the app with `/me?device=` from `lib/device.ts`. "X আগে" = `useAgo()` in `i18n.ts`. Action buttons: `.jk-neo` + tone in `globals.css`. `/admin` itself is a 404. Never import admin code from `/app`.
- **Landing:** `components/landing/` → `LandingPage` (server) + small client parts `LandingNav`, `LandingDemo` (sums: `lib/demoKhata.ts`), `DueCalculator`; styles `landing.css`. Must not import the khata service or a database.
- **Login lost:** `SignInAgainError` (`lib/cloudBackup.ts`) → bar in `CloudBackupRunner`; last login, masked: `lib/lastLogin.ts`.
- **First screens:** `WelcomeScreen` (one button → `AuthScreen`; banner `/brand/welcome-banner.webp`, precached in `public/sw.js`). `AuthScreen.onTryWithoutLogin` is TEMPORARY: it shows only while `provider.available` is false.
- **Install / in-app browsers:** `lib/pwa.ts` (`isInAppBrowser`, `isAndroid`, `chromeIntentUrl`). `components/landing/InAppBrowserBanner.tsx` shows on the landing page and (`variant="app"`) at the top of `AppShell`'s main. `InstallCard` (`components/pwa/PwaPrompts.tsx`): prompt → own button, iPhone → Share steps, other Android → ⋮ menu steps, in-app → hidden. Installed or not: `getInstallState` / `checkInstalled` (idle → installing → installed) and `components/pwa/InstallStatusSheet.tsx`; listeners in `ServiceWorkerRegister` (every page).
- **First-run guide:** `components/onboarding/FirstRunGuide.tsx`. A step = a row in `STEPS` + a `data-guide="<id>"` on the element. Replay with `replayGuide()`.
- **Version:** bump `package.json` "version" for every phone release (`lib/version.ts` reads it; shown in Settings, used on tutorial videos).
- **Future (not built): tutorial "দেখুন" links.** Plan: one registry `lib/tutorials.ts` (`{ feature: 'sale' | 'dues' | …, url, version }`) and one `<TutorialLink feature="…" />` that renders nothing offline or when no URL is set. Feature screens only add that one tag.
- **Referral / user ID:** `components/settings/AccountSection.tsx` (profile) and `lib/referral.ts`. The values always come from the server (`AuthUser.referralCode`, `referralStats`), never from the app. Sign-up sends an optional `referralCode`. Contract: BACKEND_CONTRACT §8.
- **Date filters:** any list filtered by date uses `usePeriodFilter` + `<PeriodFilter>` (`components/ui/PeriodFilter.tsx`), which includes any month + year. Don't add a new period selector.

## Tests (`npm test`; also `npm run typecheck` and `npx next build`)
- On Windows, use `npm test`, not bare `npx vitest`. `scripts/test.mjs` fixes the drive-letter case that breaks Vitest 5.
| File | Covers |
|---|---|
| `service.*.test.ts`, `financeCalculator.test.ts` | Accounting behaviour and invariants, running the real Dexie on fake-indexeddb |
| `migration-preservation.test.ts` | Schema lock, data survives a restart or upgrade |
| `design-system.test.ts` | Tokens, contrast, conventions above |
| `pwa.test.ts` | Manifest, SW rules, icon/logo assets |
| `landing.test.ts` | Routing split, honest-claims guard |

## Accounts & access (S10)
- **`lib/auth.ts`:** the `AuthProvider` interface. Today it's `noBackendAuthProvider` (refuses honestly). The context's `auth` is always `local`.
- **`lib/access-policy.ts`:** `decideAccess(cachedSub)` gives full / grace / read_only. Context actions that change records throw `READ_ONLY_MESSAGE` when read-only.
- **`/preview`** (development only) shows the OTP, logout-guard and claim-flow designs.
- **[docs/BACKEND_CONTRACT.md](BACKEND_CONTRACT.md)** is everything the backend must implement.

## Performance (S13)
- **Long lists use `usePaged` + `<ShowMore>`** (100 rows per page). **Keep this for any new long list.**
- **Dexie is opened with `cache: 'disabled'`.** Don't re-enable it without measuring restore time.
- **Timing log:** set `localStorage.jk_perf = '1'` in the browser console.
- **AP-8 is done.** What's left on 20k-sale khatas is React recompute (≈380 ms per save at 4× throttle).
- **Large-data tests** use `tests/helpers/fixtures.ts` (test-only).
- **Owner checklists:** [REAL_DEVICE_TEST.md](REAL_DEVICE_TEST.md) and [MVP_ACCEPTANCE.md](MVP_ACCEPTANCE.md).

## Workflow
- Work on the **`dev`** branch; pushes there don't deploy (`vercel.json`).
- Merge to **`main`** only when a phone check is needed; Vercel deploys `main`.
- **One commit per step:** tests + typecheck + build green, then update `CHANGELOG.md`, `DEVELOPMENT_STATUS.md` and this file if the structure changed.
- **Dexie changes are additive versions only** (`version(n).stores(...).upgrade(...)`). Never drop or rewrite user data.
- **Dev gotcha:** if the dev server shows stale styles, stop it, delete `.next/dev` and restart.

## Rules added 2026-11-29
- Parties are soft-deleted (`deletedAt`); lists and pickers filter them out, old entries still resolve the name. Delete is refused while `balance !== 0`.
- `cash_adjustment` money movements change balances but are skipped by period flows and the daily chart.
- New context actions whose name starts with `delete` are write actions (blocked when read-only).

- **Admin look:** `components/admin/tones.tsx`: one colour = one meaning (`TONES`, `userTone`, `PAYMENT_TONE`), striped rows (`ZEBRA`), box heads (`SectionHead`). `AdminUserDetail`: tabs on phones, all parts from `xl`. New numbers / filters / note come from the backend `routes/admin.ts`; hidden when an older server does not send them.

- **Sheet head colour (23/12/2026):** `components/ui/ModalSheet.tsx` `tone` + `icon`; each file in `components/sheets/` sets its own. Home due boxes: `components/views/DashboardView.tsx`.
- **Privacy / terms (23/12/2026):** `app/privacy`, `app/terms`, `components/legal/` (page, links, contact). When the app starts keeping something new, update the privacy text.
- **Product rows in sale / purchase (23/12/2026):** `components/ui/ProductPick.tsx`; entry kind buttons: `components/ui/EntryModeCards.tsx`.
