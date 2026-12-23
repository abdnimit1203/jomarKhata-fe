# Changelog

All notable changes to the Jomarkhata frontend. Steps refer to the approved frontend plan (S0–S13).

## Unreleased

### Shorter sale and purchase forms (owner), 2026-12-23
- "শুধু টাকা · পণ্য ধরে · ট্রান্সফার" is one row of small coloured buttons with one line of help; less padding, total and save button on one line, four ways of paying in one row, each with its own colour.
- Products: own colour and first letter each, the same in the list and in the chosen box; long names wrap (`components/ui/ProductPick.tsx`).
- Settings: the super admin badge no longer breaks on narrow phones; the admin panel link is a full button. Privacy page mentions "খাতা খালি করুন".

### Privacy and terms (owner), 2026-12-23
- Two short pages, `/privacy` and `/terms`, linked in small text under sign-in, in the landing footer and at the bottom of settings. Contact comes from the admin settings.
- Landing: "হিসাব আপনার ফোনেই থাকে" now also says a copy is online, to match the policy.

### Colours that tell things apart (owner), 2026-12-23
- **Sheets:** the head has the feature's own colour and icon: বিক্রি green, কেনা blue, বাকি orange, টাকা ফেরত teal, খরচ red, stock indigo, party purple (`ModalSheet` `tone` / `icon`). Details of an entry use the same colours.
- **Home:** বাকি পাবেন light green, ফেরত দেবেন light red, with an arrow in / out, like the বাকি page.

### Delete a user, floating admin menu (owner), 2026-12-23
- **Delete for good** on the user page: login (Firebase), khata, copies, payments, reports and photo. Two steps: what is lost (with "lock instead"), then the last 4 digits of the ID. Super admins can't be deleted. Needs the backend with `DELETE /admin/users/:accountId`.
- "বন্ধ করুন" is now called "লক করুন".
- Phone menu: a floating bar; the open page's icon floats up.

### Admin panel for a phone (owner), 2026-12-23
- **One user:** name, ID (tap to copy), call / WhatsApp / email on top; four numbers (days left, last opened, entries, total paid); phones show তথ্য · মেয়াদ · হিসাব · রেফারেল one at a time, wide screens show all. History is a list, no sideways table. Blocking now asks first. Private admin note.
- **Users:** filter chips with counts (new: আজ খুলেছে, অনলাইনে কপি নেই), search while typing, own order, WhatsApp on each row. The list is kept when coming back from a user.
- **Dashboard:** "এখন যা দেখা দরকার" (payments, reports, ending, quiet, no online copy) and app use (today, 7 days).
- **Colour with a meaning** (`components/admin/tones.tsx`): each box, tab and filter has its own colour; table rows are striped and carry the colour of their state (paid, trial, grace, over, blocked). Payments are cards on phones, so approve / reject stay on the screen. The "ফেরত দিন" button was white on white.
- Bottom menu on phones. Needs the backend with the new numbers; with an older one those parts stay hidden.

### Another email's khata on this device: one clear screen (owner), 2026-12-23
- Signing in with a different email used to open the other shop, with a hard question at the bottom. Now the signed-in email's own khata is shown first and already chosen; "এই খাতা খুলুন" opens it. The other khata is a second choice only when it has entries; an empty one is not asked about. A safety copy stays on the device.
- Nothing online for that email: says so, and offers the earlier email or keeping this khata. No net: "পরে করব" opens the app (the bottom bar asks again).
- Phones synced by a very old version (owner not written down): with later entries on the phone nothing is chosen beforehand, and the screen says the phone has later entries.
- The other shop's name is no longer sent to the signed-in account.
- Last-login hint shows both ends: `abc***123@gmail.com`.

## 0.7.0 — 23/12/2026
Sign-in that finds the old khata, three-step setup, interactive landing page, install status, login-loss safety, guard for newer khatas. Everything below down to 0.6.0.

### "Did it install?" is answered (owner), 2026-12-23
- After "ইনস্টল করুন" a sheet shows a small home screen: "ইনস্টল হচ্ছে…", then "ইনস্টল হয়েছে" with "অ্যাপ খুলুন" once the browser confirms it (`appinstalled`, or `getInstalledRelatedApps`). After 45 seconds without an answer it says where to look.
- Later visits in the browser: the landing buttons say "ইনস্টল করা আছে, খুলুন" and Settings says the app is on this device. If the app was removed, the install button comes back.
- The landing page did not remember an install before (its listener was only loaded inside the app). iPhone gives websites no such answer: the steps stay.

### Old user or new user? Asked right after sign-in (owner), 2026-12-23
- **Khata online:** "আপনার আগের হিসাব পাওয়া গেছে" lists the newest copy (already chosen) and the earlier ones with date, entries and size; "এই হিসাব আনুন" brings the chosen one and opens the app. Nothing is brought unasked any more. An earlier copy says what will not show; the server keeps the newest too.
- **Old account, nothing online:** says so with the email, and offers another email, a backup file, or a new khata. A brand-new account goes straight to the shop setup, which has a small "আগে হিসাব রাখতেন? খুঁজে আনুন" link back.
- **Development console:** the hydration error caused by Bitdefender's browser extension (`bis_skin_checked`) is gone (`lib/extensionAttributes.ts`, development only).

### Landing page to try with a finger, safer when a login is lost (owner), 2026-12-23
- **Landing:** night-blue ledger look, floating glass top bar (white after the hero, marks the section being read, small menu on phones). **Try-it khata** in the hero (`LandingDemo`, sums in `lib/demoKhata.ts`): pick an amount, tap বিক্রি / বাকি / আদায় / খরচ, switch the internet off and keep writing. Nothing is stored or sent. **বাকির হিসাব** (`DueCalculator`): the visitor's own numbers. No new package, no scroll script; the 115 KB hero picture is no longer loaded. Styles in `landing.css`, not loaded by /app. FAQ answer about a lost phone corrected.
- **Google sign-in ended while the app still knows the account:** sync used to fail silently ("নেট দেখুন"). Now a bar says the khata is safe on this phone and asks to sign in again (`SignInAgainError`).
- **Wrong Gmail:** the sign-in page shows the last login masked (`lib/lastLogin.ts`); an account without a khata says which email it is and offers the other one.
- **Newest online copy can't be read on a new phone:** the earlier copies can be chosen in `FindKhata`. Written by a newer app → only "আপডেট".
- A shop started under account A that never went online is no longer joined into account B: it asks "কোন খাতা রাখবেন?".
- Development on a local server says so on the sign-in pages.
- Checked by hand: shop + sale in the live version (`main`), then this version on the same address: every row identical, still signed in. No database change.
- Tests: `tests/landing-demo.test.ts` (4), `tests/find-khata.test.ts` (+4).

### Clean sign-in, khata comes by itself, step-by-step setup (owner), 2026-12-23
- **Sign-in page:** one glass card. Google button (official G) on top, "অথবা", email → password on the next step. New account = the link under the card. A `?ref=` code is shown and used; without one, a new account is asked once, as before.
- **After signing in** the app looks for the account's khata (`FindKhata`): found → brought by itself, home opens, and a popup says the shop, first and last entry date and number of entries (`KhataArrived`). None → shop setup. Server or net problem → "আবার চেষ্টা করুন", never the setup questions. Returning owners don't get the rules sheet or the button tour. `CloudRestoreOffer` is gone (earlier copies: Settings → ব্যাকআপ).
- **Shop setup in 3 steps:** shop name + type (tap, nothing pre-chosen) → owner + mobile → cash in hand (optional). A backup file is a small link on step 1.
- **Home:** a nearly empty khata shows "শুরু করুন, মাত্র ৩টা কাজ" (`StarterSteps`); install and video cards moved below today's numbers. **আরও:** books as tiles, tools as rows. **PC sidebar:** grouped with headings.
- "ইন্টারনেট সংযোগ নেই" is said only when the phone is offline; when our server doesn't answer: "সার্ভারের সাথে যোগাযোগ হচ্ছে না" (code `unreachable`).
- Phone number field: the second outline inside the box is gone.
- **Order khata, step 1 (guard only):** `khataFormat` in backups and pieces. A khata written by a newer app is refused with "অ্যাপ আপডেট করুন" and never overwritten. Must be live about 7 days before anything writes orders (`docs/plans/ORDER_KHATA_PLAN.md` §6).
- Tests: `tests/find-khata.test.ts` (8), `tests/delta-sync.test.ts` (+3); sign-in tests follow the new page.

### Packages upgraded, lighter start, keyboard focus in sheets, 2026-12-23
- **Lighter /app:** first-load JavaScript 429 KB → 374 KB (gzip). The `motion` library is gone: sheets, dialogs and toasts use CSS animations (`globals.css` `jk-*`) through `components/ui/Presence.tsx`. The photo compressor loads only when a photo is uploaded. Screens and entry forms are still loaded at start on purpose (offline-first).
- **Keyboard / screen reader:** an open sheet or dialog now holds the focus (Tab stays inside) and gives it back on close. A closing form is `inert`, so a second tap can't press its buttons.
- **Packages:** Next 16.5.3, React 19.3, Tailwind 4.3.5, Firebase 13.5, lucide-react 1.x, TypeScript 6.0, ESLint 9.39.5, Vitest 5.1.2 and others. Removed unused: `motion`, `@hookform/resolvers`, `class-variance-authority`, `@tailwindcss/typography`. `npm audit`: 8 → 0.
- Not taken: ESLint 10 and TypeScript 7 (`eslint-config-next`'s plugins don't support them yet). `tsconfig` lost `baseUrl` (deprecated in TypeScript 6; `@/*` works without it).
- Tests: `tests/startup-weight.test.ts` (6).

### Backup made light + whole-khata PDF (owner), 2026-12-06
- Settings → ব্যাকআপ now shows one status line and three clear buttons: **এখন সিঙ্ক করুন** (asks হ্যাঁ / না), **ফোনে নামান** (→ PDF খাতা / খাতার ফাইল), **ফেরত আনুন** (file or online + আগের হিসাব). Auto-sync switch, password, last file time and safety copy moved under a folded "আরও". Intro sentence and long labels removed.
- New **PDF খাতা**: the whole khata like a paper khata (summary cards, then বাকির খাতা, বিক্রি, কেনা, খরচ, বাকি ও আদায়, পণ্য ও স্টক as coloured tables, oldest first, totals). Made on the phone with "Save as PDF"; nothing goes to the server. An earlier copy can be opened as a PDF too.
- Every download carries date and time: `jomarkhata-<shop>-dd-MM-yyyy_HH-mm.json` (and the PDF's name, the safety copy).
- Tests: `tests/khata-pdf.test.ts` (4).

### Admin: show the 7-day grace (owner), 2026-12-06
- After a shop's end date the app still lets it write for 7 days. The admin used to show only "মেয়াদ শেষ", so a shop still writing looked like a bug. Now: amber pill "গ্রেস চলছে" + chip "গ্রেস · N দিন বাকি" during those days, then red chip "লেখা বন্ধ". User detail says it in words. Same `GRACE_DAYS` as the app (one number). Tests: `tests/admin-grace.test.ts` (4).

### Earlier copies: 2 kept, size shown, pick one on a new phone (owner), 2026-12-06
- Server keeps the current online copy + the newest 2 earlier copies per user (was 7). Older ones are removed the next time that user's copy is saved. Not 1: an auto-sync could overwrite the only good copy.
- New phone login ("আপনার খাতা অনলাইনে আছে"): the newest copy now shows its size (KB) and entries, and below it "অথবা আগের কপি" lists the earlier copies (date-time · KB · entries). Tap → হ্যাঁ / না → that khata comes to this phone and, as a reset, to every device (the replaced one stays as an earlier copy = undo).
- Settings → আগের হিসাব: each copy also shows its KB.

### Home: "অনলাইনে রাখুন" bar (owner), 2026-12-05
- While this device has entries not online yet, a small bar on top of home: "N টা নতুন হিসাব অনলাইনে যায়নি" + "অনলাইনে রাখুন". The button sends at once (no 20-min gap) and brings the other devices' entries in. It hides by itself once an automatic round has sent them.
- Tests: `tests/copy-reminder.test.ts` (+1).

### Weekly reminder: keep a copy in WhatsApp / Drive (`../docs/plans/EFFICIENT_SYNC_PLAN.md` step 4), 2026-12-05
- The home-screen bar now says "খাতার কপি WhatsApp বা Drive-এ রাখুন" (no "ব্যাকআপ"). Its "রাখুন" button opens the phone's share sheet with the khata file (WhatsApp, Drive …); on a PC it downloads the file. Closing the share sheet does nothing.
- ✕ ("এখন না") hides it for 7 days. Signed in: "বাড়তি নিরাপত্তা, সপ্তাহে একবার।"; not signed in: "লগইন নেই: ফোন হারালে হিসাবও হারাবে।"
- Tests: `tests/copy-reminder.test.ts` (5).

### "আগের হিসাব": bring back an earlier khata (FE-1 Q15, `../docs/plans/EFFICIENT_SYNC_PLAN.md` step 3), 2026-12-04
- **Settings → ব্যাকআপ ও নিরাপত্তা → "আগের হিসাব"** (signed in): a plain list of earlier copies (date · kind · entries). Tap one → it is shown next to this phone's khata → "হ্যাঁ, এটা আনুন" / "না". Yes: this phone's unsent entries go up first, then the copy replaces the khata here (a safety copy stays on the phone) and on every device. The khata it replaced appears in the same list, so a wrong choice can be undone.
- **Admin → user page → "আগের হিসাব"**: the same list with "ফেরত দিন" (asks first; Telegram alert). The user's devices take it on their next round.
- Needs BE `f52d6a1` (earlier copies kept once a day and before every reset, newest 7).
- Tests: `tests/earlier-copies.test.ts` (5).

### Lighter outbox on the phone (`../docs/plans/EFFICIENT_SYNC_PLAN.md` step 2), 2026-12-04
- `ledgerTransaction` no longer copies every written row into `syncQueue` (measured 04/12: the outbox was ~55% of a khata's size). It only marks "table/id" in `pendingRows`; the mark goes once the row is online.
- **Dexie v5** empties the old `syncQueue` once (its items were only copies of rows that stay in their own tables, never sent anywhere). Restoring an old file backup skips its outbox items; new file backups carry an empty outbox.
- "হিসাব কোথায় রাখা আছে" now tells the truth: signed in → "সব হিসাব অনলাইনেও আছে" or "N টি পরিবর্তন এখনো অনলাইনে যায়নি"; signed out → "অনলাইনে রাখা বন্ধ" (it used to say the online copy wasn't switched on yet). A record shows "অনলাইনে সংরক্ষিত" once it is online.
- Removed the never-used S9 sync engine (`lib/sync/`, `tests/sync.test.ts`).
- Tests: `outbox-coverage` now checks pending marks; `pending-rows` +4; schema lock → v5.

### Lighter online copy, step 2ঘ: switched on (`../docs/plans/EFFICIENT_SYNC_PLAN.md`), 2026-12-04
- The app now sends only changed rows: the runner, Settings → "এখন রাখুন" and logout run one sync round (`actions.syncOnline` → `deltaSync`). A round runs when the app opens / comes back to the front (other devices' entries come in at once) and ~20 s after a change (sends at least 20 min apart; at once when the app is closed). The whole khata goes online only on a device's first round, once a day, or after a reset.
- "এই ফোনের খাতা রাখুন" (another account's khata) is now a reset (new epoch) instead of a forced whole-copy save. A copy brought in from online (Settings or the choice) starts the next round from that copy and brings in newer pieces right away.
- A restore clears the device's pending rows (except when another device's reset keeps this device's unsent rows on top).
- **Deploy order:** BE `8d1294c` (step 2খ) must be live before this FE goes to `main`.
- Tests: wiring tests updated (`cloud-pull`, `online-copy-safety`), `tests/pending-rows.test.ts` +2.

### Lighter online copy, step 2গ: only changed rows (`../docs/plans/EFFICIENT_SYNC_PLAN.md`), 2026-12-04
Built and tested; **not switched on yet** (the auto runner still sends whole copies until step 2ঘ). Nothing changes for users in this step except the database upgrade.
- **Dexie v4: `pendingRows`** (`{key:'table/id', table, id, at}`, additive, starts empty). Written only inside `ledgerTransaction` (each written ledger row + its audit log rows), so restore, joins and pulled rows never become pending. Moving legacy data to demo clears it.
- **`lib/deltaSync.ts` (`deltaSync(deps)`):** pull (`GET /me/changes`) → join each piece with `mergeKhata` → write only the changed rows (`applyRowChange`, one transaction, refused if the owner wrote meanwhile) → push pending rows + their linked rows as pieces (`POST /me/changes`, ≤200 rows each) → once a Dhaka day a full copy with `upto`. Epoch handling: another device's reset → its copy + only this device's unsent rows (cleared entries stay cleared); an old app's whole-copy save → full join. First run on a device = full join. Another account → ask, nothing sent.
- `lib/cloudBackup.ts`: `uploadFullCopy` (PUT with `upto/epoch/reset`), downloads return `epoch/upto/seq`, `CloudConflictError.code/body`, exported `gzipBase64`/`gunzipBase64`/`token`/`cloudAccount`.
- Tests: `tests/delta-sync.test.ts` (12: pieces, PC + phone offline, void follows, piece ≪ full copy, entry during pull, reset, old app, other account, daily full copy + new device), `tests/pending-rows.test.ts` (4, real DB); schema lock → v4.

### Lighter online copy, step 1 (`../docs/plans/EFFICIENT_SYNC_PLAN.md`), 2026-12-04
- The online copy no longer carries the outbox (`syncQueue`): measured 04/12 it was ~55% of every upload (390 of 700 KB gzip per 1,000 entries) and is never sent anywhere (`buildCloudBackupJson`). File backups still include it.
- Auto uploads at least 20 minutes apart (was 5, `AUTO_GAP_MS`). Closing the app and the "অনলাইনে রাখুন" / "এখন রাখুন" buttons still send at once.
- Test: `tests/pull-race.test.ts` (+1).

### One khata on every device: PC + phone entries are joined by themselves (ADR 0001), 2026-12-04
Owner: "users only know one khata; nothing may be lost; never ask". Replaces the "কোন খাতা রাখবেন?" choice of FE-1 step ka for the same account.
- **`lib/khataMerge.ts` (`mergeKhata`, pure):** joins two copies record by record. Union by id (nothing is hard-deleted); a clash on the same record → void wins, then higher `revision`, then later `updatedAt`, then the online copy; linked money/due/stock rows follow their sale/purchase/expense/due's winner (never half of each side); due running balances, party balances and stock are recomputed; duplicate invoice/bill numbers get the next free number.
- **`joinWithOnline` / `saveOnlineSafely({ join })` in `lib/cloudBackup.ts`:** when the server refuses a save (409, same account), download the online copy, join, put the joined khata on this device quietly (restore = one transaction + safety copy, refused if a new entry came meanwhile → tried again later), then online. Retries up to 3 times if another device saves at the same moment. Runner, Settings → ব্যাকআপ and logout all use it; the runner also joins right after opening when both sides changed. No toast.
- The bottom-bar choice (`CloudChoice`) now appears ONLY for another account's khata on this device (Q5), worded without "অনলাইন".
- Tests: `tests/khata-merge.test.ts` (9, real data layer: owner's PC-rename + 10 offline phone sales, void vs edit, edit vs edit, a losing side's new money row, collections and stock on both, stability); `tests/online-copy-safety.test.ts` rewritten (13: PC + phone offline, entry during the join, lost mark, other account).

### Bringing in a newer online copy never wipes a new entry (architecture plan 1ঘ), 2026-12-04
- On a slow net the auto pull downloads for a while; if the shopkeeper wrote an entry meanwhile, the replace used to wipe it. Now the pull remembers a write count (`db/writeCounter.ts`, a Dexie DBCore middleware that counts every write to the khata's tables) and `restoreBackup(text, undefined, { unchangedSince })` checks it as the FIRST step inside its own transaction → `PhoneChangedError`, nothing replaced, the pull answers `both_changed`. A form opened during the download also cancels it. Nothing new is shown to the user.
- Tests: `tests/pull-race.test.ts` (5, real data layer incl. a sale at the same moment as the replace), `tests/cloud-pull.test.ts` (+1).

### Online copy safety — FE-1 step ka (two phones, other accounts), 2026-12-04
Decisions: `../docs/plans/FE1_ONLINE_COPY_DECISIONS.md` (Q1, Q2, Q5, Q7–Q9). Replaces the 03/12 "this phone force-saves + one-phone note" rule.
- **A real second phone never gets overwritten by itself any more.** When this phone had matched the online copy and the online copy changed since, auto saving stops and asks "কোন খাতা রাখবেন?". Only a phone that lost its online mark (base null) AND has at least as many entries goes online quietly; a bigger online khata is never wiped (`resolveAutoConflict` / `conflictAction` / `saveOnlineSafely` in `lib/cloudBackup.ts`).
- **The choice sits in the bottom bar** (`components/settings/CloudChoice.tsx`, also in Settings → ব্যাকআপ): "⚠️ অন্য একটা ফোনেও এই খাতায় লেখা হয়েছে।", both khatas' entry count and last time, [এই ফোনের খাতা রাখুন] / [অনলাইনের খাতা আনুন], each with a yes/no. ✕ hides it until the app is opened again. Writing entries is never blocked.
- **Logout without choosing** is allowed after the note "এই ফোনের নতুন হিসাব অনলাইনে রাখা হয়নি, খাতা ফোনেই থাকবে।".
- **Per account:** the online mark belongs to one account (`setCloudAccount`, `jk_cloud_account`). Signing in to another account on the same phone counts as "not matched yet"; that phone's khata never overwrites the other account's online copy without asking.
- Tests: `tests/online-copy-safety.test.ts` (17: A/B offline phones, account switch, base null both ways, old phones) with a fake server following the backend rule; `tests/one-phone-warning.test.ts` removed (rule replaced). Backend unchanged.

### Shop setup: owner's name required, "change later" note, 2026-12-04
- Opening a khata now needs **দোকানের নাম, মালিকের নাম and মোবাইল নম্বর** (all marked *). Mobile was already required; the owner's name is new (screen + service `createShop`). Existing shops are not affected; Settings keeps the owner's name optional.
- A blue note under the details: "এই তথ্যগুলো পরে যেকোনো সময় বদলাতে পারবেন: সেটিংস → দোকানের তথ্য।"
- Tests: `tests/first-run.test.ts` (+2).

### Stock transfer (0-taka), gas/pharmacy categories & business types, Ledger PDF download, 2026-12-03
- **Stock transfer (`transfer`):** `SaleFormSheet` now has a 3rd option **পণ্য ট্রান্সফার (টাকা ছাড়া)** for giving stock to another party/shop (e.g. a brother's shop) without creating a 0-taka sale or affecting cash/dues (`transferStock` in `services/jomarkhataService.ts`, `recordStockTransfer` in `context/JomarkhataContext.tsx`, `reason: 'transfer'` with `partyId`/`partyName` on `StockMovement`).
- **Transfer histories everywhere:** shown in product `StockHistorySheet` (`lib/stockHistory.ts`, `ProductAndPartySheets.tsx`), on the party's page in `DuesView.tsx`, in `ReportsView.tsx`, and as a dedicated **ট্রান্সফার** filter chip in `LedgerView.tsx` (`buildUnifiedLedger` in `services/financeCalculator.ts`).
- **Ledger PDF download:** `LedgerView.tsx` now has a **পিডিএফ ডাউনলোড** button (`ledgerReportHtml` + `printHtml` in `lib/dailyReport.ts`) exporting the filtered day/month/type list.
- **Categories, units & business types:** added `গ্যাস সিলিন্ডার ও এলপিজি`, `ওষুধ ও ফার্মেসি` (`PRODUCT_CATEGORIES`), `সিলিন্ডার`, `পাতা` (`PRODUCT_UNITS` in `lib/format.ts`), and `গ্যাস সিলিন্ডার দোকান`, `ফার্মেসি / ওষুধের দোকান` (`BUSINESS_TYPES` in `ShopSetupScreen.tsx`).
- **Tests:** added `tests/transfer.test.ts` (40 test files, 355 tests passing).

### One phone at a time: no more "দেখুন ও ঠিক করুন" dead end, 2026-12-03
- **Problem (owner's screenshot):** the yellow bar "অনলাইনে অন্য ফোন থেকে রাখা নতুন খাতা আছে। এই ফোনের খাতা এখন অনলাইনে রাখা হচ্ছে না।" showed for people who never used a second phone (any phone that lost its "last synced" mark: khata cleared, file restore, browser storage wiped), it stopped online saving, and its button only opened Settings with the backup group folded — nowhere to act.
- **Now (owner's rule: one phone at a time, just warn):** when the online copy moved on, **this phone's khata is saved online anyway** (the server keeps the replaced copy as `previous`). If this phone had synced before (so another phone/browser really saved in between) a small closable note says "⚠️ আপনার খাতা অন্য একটা ফোন বা ব্রাউজারেও খোলা হয়েছিল। এই ফোনের হিসাব অনলাইনে রাখা হলো। একসাথে দুই ফোনে খাতা চালাবেন না।" A phone that never synced here gets no note.
- **Only exception:** the online khata has MORE entries than this phone (e.g. a new phone that started empty) → it is never wiped automatically; the bar's "কোন খাতা রাখবেন — বাছুন" opens Settings with **ব্যাকআপ unfolded and scrolled to**, where the choice now shows right away. Logout follows the same rule.
- **"নতুন হিসাব এখনো অনলাইনে রাখা হয়নি" bar that never went away:** it only remembered uploads, so after a pull / restore from online, or when the khata already equalled the online copy, it stayed — and "এখন রাখুন" found nothing to send and said nothing. Now the phone remembers when it was last **known in sync** (`lastInSyncAt`: upload, "nothing new" check, pull/restore; phone clock), and the button always answers: "খাতা অনলাইনে রাখা হয়েছে ✓" / "সব হিসাব আগেই অনলাইনে আছে ✓" / "অনলাইনে রাখা যায়নি…". It also waits for a background check instead of silently doing nothing.
- `resolveAutoConflict` in `lib/cloudBackup.ts`; `requestSettingsGroup` in `SettingsGroup.tsx`. Tests: `tests/one-phone-warning.test.ts` (8).

### Admin settings: delete asks "হ্যাঁ / না" first, 2026-12-03
- **সেটিংস → প্ল্যান, ভিডিও, QR ছবি:** the delete button used to remove at once. Now it opens a dialog "মুছে ফেলবেন?" with **হ্যাঁ, মুছুন / না**. Plans and videos still change on the server only after that box's Save; the QR image is deleted right away, and the dialog says so.
- **Tutorial video boxes are numbered and coloured:** a round number (১, ২, ৩…) shows the order, and each box gets its own light colour with a coloured left edge (blue, green, orange, purple, teal, gold, red, sky, then repeats), so it is easy to tell the boxes apart. The white fields stand out on the colour.
- **Same video link twice:** the video box warns "এই লিংক আরেকটা ভিডিওতেও আছে". The landing page and the app's video list no longer use the link alone as the React key (a repeated link gave a "two children with the same key" console error).
- Test: `tests/admin-tools.test.ts` (+1).

### Purchase/sale "কীভাবে লিখবেন?" cards, new product from the purchase, stock history by date, 2026-12-03
- **(f) Mode switch people can see:** the pill track "সহজ কেনা | স্টকে পণ্য কেনা" (and "সহজ বিক্রি (দ্রুত) | পণ্য থেকে বিক্রি") looked like two words, so shopkeepers didn't know it was a switch. Now two big cards under "কীভাবে লিখবেন?": **শুধু টাকা** (মোট কত টাকার মাল/বিক্রি) and **পণ্য ধরে** (কোন মাল কয়টা — স্টক বাড়বে/কমবে), with a ✓ on the chosen one (`components/ui/EntryModeCards.tsx`). A new entry starts on "শুধু টাকা" when the shop has no products, otherwise on what this phone used last time.
- **(e) New product right inside the purchase:** under the product list, "➕ “<search>” নতুন পণ্য হিসেবে যোগ করুন" opens a small form (name, unit, buy price, sell price optional). The product is made with **stock 0** and put in the cart with qty 1, so the purchase adds the stock once. Same name twice is refused. Works offline.
- **Stock history by date:** each product card on the stock page has **ইতিহাস**: when it was bought, sold, added or taken out by hand, newest first (dd/MM/yyyy), with totals মোট কেনা / মোট বিক্রি / হাতে যোগ / বিক্রি ছাড়া বাদ (`lib/stockHistory.ts`, `StockHistorySheet`).
- **স্টক যোগ / কমান** now has a **date** (e.g. the brother took 6 yesterday) and ready reasons (নিজে / পরিবার নিল, অন্যকে দিলাম, নষ্ট / মেয়াদ শেষ, হারিয়ে গেছে …), plus the hint "টাকা পাবেন? তাহলে বিক্রি হিসেবে লিখুন". Service `adjustProductStock(id, delta, note, date?)`.
- Plan: `../docs/plans/DEVICE_ONBOARDING_PURCHASE_PLAN.md` (e, f). Tests: `tests/purchase-entry.test.ts` (6).

### Admin: which device opened the app, 2026-12-03
- **User page → "ডিভাইস":** the last 5 devices the app was opened on, newest first, e.g. "Android 14 · RMX3830 · Chrome" + **অ্যাপ** (installed) / **ব্রাউজার** chip + "X আগে".
- The app sends a small description with `GET /me` (`lib/device.ts` → `getDeviceInfo`). Chrome hides the phone model in its user-agent ("Android 10; K"), so the real model and Android version come from client hints (`navigator.userAgentData`); Samsung Internet / Facebook still show it in the user-agent; iPhone and Firefox show only the platform.
- Backend: `devices` on the user (max 5), written with the hourly "last seen" or at once for a new device, so it costs almost no writes. Display only, never used for security.
- Tests: `tests/device-info.test.ts` (5); backend `tests/api.test.ts` (+1).

### Other device's newer khata comes in by itself (multi-device step 1), 2026-12-03
- **When the app opens or comes back to the front, it checks the online copy first** (`pullIfNewer` in `lib/cloudBackup.ts`, called by `CloudBackupRunner`). If another device saved a newer copy **and this phone has nothing new since it last matched one**, the newer copy replaces this phone's khata, on the same screen, with a toast "অন্য ডিভাইসে করা নতুন হিসাব এই ফোনে আনা হয়েছে।" Owner's example: shop name changed A → B on the PC, and the phone shows B next time it opens. A is never pushed back.
- **Safe by design:** never while a form/sheet is open; never when this phone has new entries (`both_changed` → the existing save guard and choice stay until the merge step, see `../docs/plans/MULTI_DEVICE_SYNC_PLAN.md`); never on a phone that was never synced or was restored from a file. The service restore keeps its automatic safety copy.
- "অনলাইন থেকে আনুন" (manual restore) now also marks the phone as in sync (`markInSync`), so later copies can come in automatically.
- New context action `applyNewerCloudCopy` (not blocked when read-only: receiving data isn't a write by the owner).
- Tests: `tests/cloud-pull.test.ts` (7).

### Facebook / Messenger browser warning inside the app, install steps for other browsers, 2026-12-03
- **Inside the app too (`/app`), not only on the landing page:** opened in Facebook / Messenger / Instagram's own browser → a yellow bar at the top: the khata written there won't be in the installed app or Chrome and may be cleared; "Chrome-এ খুলুন" (Android intent link, `chromeIntentUrl` in `lib/pwa.ts`) and "লিংক কপি করুন". Only a bar: writing entries is never blocked.
- **Landing page bar** gets the same "Chrome-এ খুলুন" button (before: only the ⋮ menu steps + copy link).
- **Install card** (dashboard, settings): other Android browsers (Firefox, Mi Browser…, or Chrome after its prompt was used up) now show the ⋮ menu → "Install app / Add to Home screen" steps instead of hiding the card. Hidden inside Facebook's browser (the bar covers it).
- Tests: `tests/pwa.test.ts` (+3).

### Less online traffic, "last used" in admin, "ফেরত দেবেন", 2026-12-02
- **Online copy uploads only when the khata changed** (`saveOnlineIfChanged` in `lib/cloudBackup.ts`). The backup file's checksum is stable for the same khata; this phone remembers `<revision>:<checksum>` of its last upload. Opening the app with no new entries now uploads nothing (before: the whole khata every time the app opened).
- **Auto uploads at least 5 minutes apart** (`AUTO_GAP_MS`, `autoUploadWaitMs`); 20 quick entries = one or two uploads. When the app goes to the background a pending change is saved at once. Manual "অনলাইনে রাখুন" in settings is unchanged (always uploads).
- **"নতুন হিসাব এখনো অনলাইনে রাখা হয়নি — এখন রাখুন"** bar when new entries have waited more than a day without going online (`cloudReminderDue`), shown even if auto backup is off; "ইন্টারনেট নেই" while offline. Writing entries offline is not affected.
- **Admin "শেষ ব্যবহার"**: users list has a column (app opened X ago · N entries · last entry X ago), the user page shows অ্যাপ খুলেছে / শেষ এন্ট্রি / অনলাইনে রেখেছে (+ app version), new filter "৭ দিন অ্যাপ খোলেনি", CSV gets the same columns. `useAgo()` in `components/admin/i18n.ts`. Backend: `/me` records last seen at most hourly; entries / last entry come from the online copy.
- **Wording (owner):** what the shop owes is "ফেরত দেবেন" (was "বাকি দেবেন"); paying a supplier is "টাকা ফেরত" (was "বাকি শোধ"); detail sheet / ledger say "টাকা ফেরত দিলাম". Hard-coded copies now read `T.payable` / `T.payOff` from `lib/terms.ts`. Colour unchanged (red). Note: the already-made videos still say "বাকি দেবেন".
- Tests: `tests/cloud-guard.test.ts` (+4), dashboard / dues / navigation tests updated.

### "▶ ভিডিও" on each page, 2026-12-01
- A white "▶ ভিডিও" pill in the top bar of a page that has its own tutorial video (sale, purchase, cash, dues, one customer, reports, stock, settings). Opens YouTube directly; hidden offline or when no video is set; pulses gently the first 3 times per page. One video per page.
- Video list ("ভিডিও দেখে শিখুন") is grouped: "প্রথমে এটা দেখুন" on top, then শুরু করুন / প্রতিদিনের কাজ / বাকি / হিসাব দেখা / আরও ভিডিও. The group comes from the page; the admin never picks one.
- Admin settings → videos: "কোথায় দেখাবে" dropdown per video, red warning on a second video for the same page, ↑/↓ to reorder.
- `lib/videoPlaces.ts`; backend `place` on each video (videos saved before get their page from the known link). Tests: `tests/video-help.test.ts`.

### Admin panel: subscribers, livelier dashboard, downloads; hand cursor + chips fix, 2026-12-01
- **Dashboard:** big "এই মাসের আয়" card (vs last month %, orders this month), each count card says what a click opens ("সাবস্ক্রাইবার লিস্ট ›"), "মেয়াদ শেষ হবে" with 7 / 30-day switch and a one-tap WhatsApp reminder, "সাম্প্রতিক পেমেন্ট" (last 5).
- **Users list:** filter is a dropdown with "পেইড (সাবস্ক্রাইবার)", "৭ / ৩০ দিনে মেয়াদ শেষ হবে"; subscribers ending soonest come first (backend); days left as a coloured chip (red ≤7, amber ≤30, green); "শেষ পেমেন্ট" column.
- **Downloads** (`components/admin/download.ts`, `DownloadButton`): the list as filtered, all pages. Reports → JSON (for the developer); users and payments → Excel CSV (BOM keeps Bangla readable).
- Payments and reports filters are dropdowns too.
- User detail: "+৩০/+১৮০/+৩৬৫ দিন", "দিন বাড়ান", "এই তারিখ পর্যন্ত", "এখনই শেষ" are slimmer colourful soft-3D buttons (`.jk-neo` in `globals.css`).
- **Whole admin panel in the soft-3D style** (owner liked it): every button is a colourful `.jk-neo`, coloured by what it does — green give/approve/solved/turn on, red reject/delete/block/end, amber reopen/set date, orange undo (revoke), blue search/save, teal add/download, indigo pages/email. Cards are raised, inputs pressed-in, the active sidebar item glows. The dark login screen (`.jk-dark`) keeps its dark fields.
- **Whole app:** buttons show the hand cursor (Tailwind v4 default was the arrow); filter chip rows no longer cut 1–2px off the top of the chips.
- Tests: `tests/admin-tools.test.ts`; backend `tests/api.test.ts` (subscriber list).

### শুরু করার আগে + browser notes, 2026-12-01
- `components/onboarding/WelcomeRules.tsx`: once per phone, before the button tour, a sheet with what to do and what NOT to do (one khata on two phones, Clear data, sharing the Gmail) + first tutorial video when online. "আবার দেখুন" in Settings replays it and the tour.
- Landing install section names Google Chrome (Brave/Edge/Samsung Internet also fine) and warns about Facebook/Messenger; `InAppBrowserBanner` shows a top warning + copy-link inside those browsers.

### Multi-phone guard for the online copy, 2026-12-01
- Every online save goes through `saveOnline` (`lib/cloudBackup.ts`). It sends the cloud revision this phone last saw; the backend refuses a stale phone (409) instead of letting it overwrite a newer copy.
- **Auto save** stops and shows a banner "অনলাইনে অন্য ফোন থেকে রাখা নতুন খাতা আছে" → settings.
- **Settings → অনলাইনে রাখা:** on conflict, phone vs online side by side (`KhataCompare`) and a red "এই ফোনের খাতা দিয়ে বদলে দিন" (force; the online copy stays as `previous`). A failed save is shown instead of failing silently.
- **Restore:** phone vs backup side by side; if this phone is newer a red warning and a confirm box are required.
- **Logout** first puts the khata online; if that fails it says why and asks again.
- Clearing the khata / opening a new shop / restoring a file resets the cloud base, so the next save asks before overwriting.
- Tests: `tests/cloud-guard.test.ts`; backend `tests/api.test.ts` (multi-phone guard).

### Architecture: shared entry and view math, 2026-12-01 (no change for the shopkeeper)
- `computeEntryTotals` in `services/financeCalculator.ts`: the sale/purchase forms (preview) and the service (save) use the same subtotal → discount → total → paid → due math. Before, only the form capped the discount.
- `sumActive`, `expenseBreakdown`, `groupDueRowsByMonth` moved out of the Sales, CashExpense, Reports and Dues views into the calculator; the Dues month filter uses `isWithinRange`.
- Tests: `tests/entry-math.test.ts`.

### Architecture: action runner, 2026-12-01 (no change for the shopkeeper)
- 22 copy-paste context actions (service call + refresh + toast) became one `save(run, message)` helper.
- Read-only guard no longer guesses writes from the action's name (regex). Each write is declared with `writes()`; `guardActions` in `lib/actions.ts` blocks them while read-only. The set of blocked actions is unchanged (pinned by `tests/action-runner.test.ts`).

### Architecture: ledger write module, 2026-12-01 (no change for the shopkeeper)
- **Outbox follows every write:** new `db/ledgerOutbox.ts` — `ledgerTransaction()` wraps all 23 ledger mutations; a DBCore middleware queues every ledger row written in the transaction, once, with its final state. Fixes latent gaps found in review: edits (sale, purchase, due, expense) did not queue their linked money/due/stock/product/party rows, purchases did not queue stock movements, and some items carried a pre-recompute copy. Sync engine is not running yet, so no user data was affected.
- **Removed:** 42 hand-written `enqueueSyncMutation` calls, `enqueueSyncMutation` and `queueLinkedVoidChanges`.
- **Party recompute** now rewrites only due rows whose running balance changed (one row per new entry instead of the whole history).
- Test: `tests/outbox-coverage.test.ts` (every action, create/edit/void).

### বাকি পাতা — দুই বাটন আর ইনস্ট্যান্ট বাকি, 2026-12-01
- **Due form, 2 buttons:** the party's role picks the two everyday cases (customer: বাকিতে দিলাম / টাকা পেলাম; supplier: বাকিতে নিলাম / টাকা দিলাম), orange + green. The 2 rare reverse cases sit behind "অন্য রকম লেনদেন?". Same service entry types, so no data change (`lib/dues.ts` mainChoices/otherChoices).
- **Two filter rows look different:** `SegmentedControl emphasis="soft"` — the second row's active chip is light blue (secondary bg, blue text, ring) under a solid-blue first row. Used on বাকি filters (সাজানো), PeriodFilter (মাস/দিন), লেনদেন type, বিক্রি status.
- **ইনস্ট্যান্ট বাকি:** a card at the top of the বাকি page (total + "বাকি দিলাম" / "টাকা পেলাম"). Amount + optional note only, no name. Stored on one built-in customer with a fixed id (`lib/instantDue.ts`), hidden from lists/pickers, cannot be edited or deleted. "বাকি দিলাম" = quick sale fully on due → counts in বিক্রি and নতুন বাকি দেওয়া; "টাকা পেলাম" = cash collection → বাকি আদায়. Fully offline; tests in `tests/instant-due.test.ts`.

### 0.6.0 — demo feedback round, 2026-11-29
**Owner asked → what was done (frontend + backend)**
- **Login required:** guest mode removed; shopkeeper's mobile number required at shop setup.
- **Mobile numbers:** one rule everywhere (`lib/phone.ts`): `+88` shown, 11 digits, English digits, Bengali digits/`+880` cleaned, checked on every save (shop, customer, supplier).
- **Required fields obvious:** red `*` on every required label + one guide line on sale/purchase/expense/due forms.
- **Time filter:** আজ · তারিখ বাছুন (month or from–to days) · সব, on every list and the report.
- **Party picker:** "search, or add new" explained, big add button; বাকি page has a wide add button.
- **Opening due side:** a new customer/supplier's earlier due can be "আমি নেবো" or "আমি দেবো".
- **Delete customer/supplier:** red button on their page; blocked while any balance is left (red message); soft delete (`Party.deletedAt`) so old entries keep the name; works offline.
- **Start-of-day cash:** report card "আজ শুরুর ক্যাশ" per channel (cash/bKash/Nagad/bank) with "মেলান": owner types the counted amount, the app records a `cash_adjustment` movement with a note (balances only, never counted as a sale/expense).
- **Report:** big "বাকি আদায়" card; **day-by-day PDF** (one row per day: sale, due collected, new due, expense, purchase, start/end cash + total) via the phone's "Save as PDF" (`lib/dailyReport.ts`); small Excel (CSV) kept for an accountant.
- **Notes** always visible on sale/purchase forms and shown in লেনদেন. **QR** tap-to-zoom + save on the renew page.
- **Settings:** all groups folded and compact; demo khata removed (real khata starts empty); backup simplified: one green "অনলাইনে রাখুন", small "ফোনে নামান" and "ফেরত আনুন" buttons, password under "আরও অপশন". The word "ক্লাউড" is now "অনলাইন" everywhere.
- **Blocked accounts:** the app turns view-only on the next online open, with a banner; unblock restores.
- **Uploads (ImageKit):** profile photo and payment QR through one shared upload function under `/jomarkhata/...` (resized before upload, limited per day, old file deleted).
- **Admin:** opens instantly from cache then refreshes, skeletons, one "পেমেন্ট" menu (orders = approved tab), users list shows shopkeeper name + mobile, logo opens the app, blocked users only in their own tab. Backend: super admin needs a verified email; admin user cached 30 s; `/admin` security headers.
- **Subscribe:** the account button now says "Subscribe" (light purple, crown); renew sheet title and banners use the same word.
- **TrxID check** (`lib/trxId.ts` + backend): bKash exactly 10, Nagad 8–10, bank 6–30, English letters/digits only; live red message, send button off until valid. Format only, the owner still verifies the money.
- Bug button a little higher and bigger. Update banner: service worker `jk-shell-v8`.
- **Owner to do:** Vercel backend → Settings → Functions → Region = Mumbai (bom1).

### 0.5.0 — plans, payment QR, tutorials, landing, 2026-11-25
- **নবায়ন (renew) redesigned in 3 steps:** plan cards with badge, struck-through "before" price, per-month price and saving; bKash/Nagad/bank tabs with the QR image, the number + copy button and the exact amount; TrxID. An internet note is always shown at the top.
- **Settings top strip:** ফ্রি ট্রায়াল / সাবস্ক্রাইবড / মেয়াদ শেষ with days left and one highlighted button to the plans (hidden for guests, who already see the guest banner).
- **Admin settings:** per-plan "কাটা দাম" and badge; QR image upload per payment method (resized to 480 px, stored in settings, served by `/config/payment-qr`); tutorial video links.
- **"ভিডিও দেখে শিখুন":** small card on home (online only, ✕ hides it for good) + a list in Settings → অ্যাপ. Links from the admin settings.
- **Landing:** real app mockups in the hero and a বাকি showcase, a video section (YouTube cover until tapped, then youtube-nocookie), a pricing section from `/config`, FAQ price answer, and the current version (from package.json) in the hero and footer.
- Google sign-in buttons show the official multicolour G.

### 0.4.0 — launch prep, 2026-11-25
- **Cloud backup (MongoDB):** signed-in users' khata is copied to the server ~20 s after any change when online (`components/support/CloudBackupRunner.tsx`, `lib/cloudBackup.ts`; gzip when supported). Settings → ব্যাকআপ shows the last cloud copy, "এখনই ক্লাউডে রাখুন" and an auto on/off switch. Restore: "ক্লাউড থেকে আনুন" inside the normal restore preview + confirmation, and offered on the shop-setup screen of a new phone. A whole-khata snapshot, not record-by-record sync.
- **Settings regrouped:** shop info open; account, backup, greeting, helpline and app folded (`SettingsGroup`), each its own colour. Logout and "খাতা খালি করুন" stay at the bottom.
- **Helpline:** WhatsApp + email set by the owner in the admin dashboard (served by `/config`, cached on the phone; env is only the fallback).
- **"সমস্যা জানান":** small tab on the right edge of every app screen → one box → admin "রিপোর্ট" tab + Telegram. On/off from the admin settings. Works for guests too.
- **Admin:** রিপোর্ট page; approving a payment and every subscription change on the user page now ask first (who, days, new end date); approved orders can be revoked ("ফেরত নিন", logged). Settings: helpline email + report-button switch.
- **Install on phones:** the install button explains what happened (installing → icon appears on the home screen; already installed; open in Chrome from Facebook; Chrome-menu steps; iPhone steps). Manifest screenshots enable Chrome's larger install sheet.
- **Slow start:** the service worker waits at most 3 s for the network before opening the cached app (weak mobile data used to hang); a start splash and a "একটু সময় লাগছে" hint after 4 s. Cache `jk-shell-v7`.
- **SEO:** developer "Abdullah Ibne Ali" (abdnimit) with GitHub link in metadata, JSON-LD and footer. Wording: বাকি instead of পাওনা-দেনা on the landing page.

### Admin dashboard + subscriptions, 2026-11-25
- **Admin panel with a left sidebar** (`app/admin/(panel)/*` + `components/admin/AdminShell.tsx`): ড্যাশবোর্ড · সাবস্ক্রিপশন রিকোয়েস্ট (pending badge) · সাবস্ক্রিপশন অর্ডার · ইউজার · সেটিংস. Tables on the right. One super-admin check for every page.
- **Dashboard:** coloured count boxes (total / trial / paid / expired / new payment requests), plus a table of subscriptions ending within 7 days.
- **Users:** search by ID, email, phone, shop or referral code; filter trial / paid / expired / blocked; pages.
- **User page:**
  - profile; who referred them, and whom they referred
  - **subscription:** +30 / +180 / +365 days or custom days, an exact end date, or expire now, with amount, method, TrxID and note; days are added on top of the remaining time
  - block / unblock
  - full subscription history
- **Payment requests:**
  - the shop owner picks a plan in the app (Settings → নবায়ন করুন), pays by bKash / Nagad / bank and sends the TrxID; Telegram alerts the owner
  - the admin approves (the subscription extends automatically, once) or rejects with a reason
  - approved requests are the **orders**
- **Settings (in the sidebar):** plans and prices (editable list), payment numbers, WhatsApp help, trial days, referral %, Telegram chat IDs.
- **`/admin/login`:** its own dark admin sign-in (no new account, guest or referral).
- **In the app:** the account card shows the plan and end date ("… পর্যন্ত · N দিন বাকি", highlighted within 7 days) with **নবায়ন করুন**; the super admin sees a badge and an "অ্যাডমিন প্যানেল খুলুন" link.
- **Backend (`jomarKhata-be`):** `/admin/stats|users|users/:id|…/subscription|…/status`, `/me/payments`, `/admin/payments` (+ approve/reject), `SubscriptionLog` and `PaymentRequest` models, plans in settings and `/config`. 16 API tests.
- Admin colours are tokens (`--color-admin-*`).

### Lock after logout, simpler settings, greeting, admin settings, 404, 2026-11-25
- **Bug fix (owner):** after logout the app no longer stays open as a guest. With no session and no guest choice, **only the login screen** shows; home, settings and every other screen are hidden.
  - Logout clears both the session and the guest choice (`appMeta.guestMode`).
  - Guest / test mode works only when picked on the login screen.
  - Nothing flashes while the session is read (`authReady`).
- **Guest mode:** a banner with a one-tap **লগইন** on every screen.
- **Settings are simpler:**
  1. shop info first
  2. **greeting** (আসসালামু আলাইকুম / নমস্কার / শুভেচ্ছা / কিছু না): used on the home header, in the বাকি reminder and in the help message
  3. backup
  4. a **compact** account card (email, ID and referral code with small copy buttons, one-line referral numbers, share + logout)
  5. help
- **Offline note on sign-in:** "এখন ইন্টারনেট নেই… আপনার হিসাব নিরাপদ আছে।"
- **Admin panel:**
  - `/admin/login` (Firebase sign-in, then a super-admin check) and `/admin/settings`: WhatsApp help number, bKash / Nagad / bank numbers, trial days, referral %, Telegram chat IDs, and bot status
  - `/admin` itself is a 404
  - noindex, not in robots.txt, never cached by the service worker (`jk-shell-v6`)
  - a test guards that `/app` never imports admin code
- **Branded 404 page** with হোম পেজে যান / অ্যাপ খুলুন.
- The help message now shows the real app version.
- 272/272 tests pass. Checked live: lock after logout, greeting, settings order, 404, `/admin` → 404, `/admin/login`.

### 0.3.0: real login + backend v1, 2026-11-24
- **Backend repo `jomarKhata-be` (new; Express 5 + TypeScript + Mongoose; hosted off Vercel):**
  - Firebase ID-token auth
  - `POST /auth/session` creates the account on first login: unique account ID (`JK-1234-5678`), unique referral code, 30-day trial, optional referral link-up, Telegram alert
  - `/me`, `/subscription`, `/config`, `/admin/me` (super admin by email)
  - security: helmet, CORS allow-list, rate limit, blocked accounts refused
  - **no passwords stored** (Firebase keeps them)
  - 7 API tests with in-memory MongoDB
- **App sign-in:**
  - Google, or email + password (sign in / new account / forgot password)
  - optional referral code at sign-up
  - **"গেস্ট / টেস্ট মোড" is always offered:** the khata stays on this phone only and nothing is sent anywhere
  - mobile OTP removed (accounts are email-based)
- **The Firebase SDK is code-split:** it loads only on sign-in or a session refresh, never at app start (checked on the production build).
- **Session handling:**
  - the session is cached on the phone (`appMeta.session`), so the app opens signed-in **offline**
  - when online it quietly refreshes `/me` (subscription, referral numbers)
  - the session's subscription feeds the existing offline access policy
- **Settings → অ্যাকাউন্ট ও রেফারেল:** guest mode shows "লগইন / নতুন অ্যাকাউন্ট"; when signed in it shows the user ID and referral code with copy buttons, and লগআউট (the khata on the phone is kept).
- **Env:**
  - `.env.example` lists `NEXT_PUBLIC_API_URL` and the 4 `NEXT_PUBLIC_FIREBASE_*` values
  - `.env.local` is created empty (git-ignored)
  - login turns on only when all are set
- **Not yet:** cloud sync of khata data, payments, admin panel (next steps).

### 0.2.0: simple start for shopkeepers, 2026-11-24
- **Welcome has one choice:**
  - a full-screen illustration (the owner's image, 760 KB → 74 KB WebP, cached by the service worker `jk-shell-v5` so it shows offline)
  - the headline sits in the empty sky; the bottom fade carries one big **"শুরু করুন"** button that goes to sign-in, because accounts are mandatory
  - "ফিরিয়ে আনুন" (restore from a backup file) stays as a small link
  - **demo and the separate "start without account" are removed from the first screen**; demo stays in Settings for training and videos
- **Sign-in screen:**
  - while accounts don't exist yet (no backend), it says so honestly and offers **"আপাতত লগইন ছাড়া শুরু করুন"**
  - the button is tied to `provider.available`, so it **disappears by itself** once a real sign-in provider exists
- **First-run guide** (`components/onboarding/FirstRunGuide.tsx`):
  - 5 short steps that dim the screen, highlight the real button, and point at it with a tapping hand: হাতের টাকা → + → বাকি → লেনদেন → আরও
  - shown once on the real khata's home screen; "অ্যাপ চালানো শিখুন" in Settings replays it
  - no library, works offline
  - targets are `data-guide` attributes; a missing target is skipped
- **Shorter forms:**
  - the sale form folds discount, description, cost and note behind **"+ আরও তথ্য"** (open automatically when editing a sale that has them)
  - shop setup asks for cash only; bKash, Nagad and bank are behind one link
- **Plain words:**
  - "সব লেনদেন (লেজার)" → "সব লেনদেন"
  - "CSV ডাউনলোড" → "রিপোর্ট ফাইল নামান"
  - "সিঙ্ক অবস্থা" → "হিসাব কোথায় রাখা আছে"
  - "শুরুর ব্যালেন্স (Opening Balances)" → "শুরুতে কত টাকা ছিল"
  - Settings' "ফোনের ডেটাবেস (IndexedDB) / লোকাল সিঙ্ক কিউ" → "অ্যাপ ও সাহায্য"
- **App version:** `package.json` → `NEXT_PUBLIC_APP_VERSION` (next.config) → `lib/version.ts` and shown in Settings ("সংস্করণ ০.২.০"). Tutorial videos use the same number.
- **Landing install button** (owner's): the icon is kept inside the button; decorative divider.
- `tests/simple-start.test.ts` (9). 263/263 tests pass.

### Referral: two kinds of referrer; lint clean, 2026-11-23
- **Two kinds of referrer** (owner decision; BACKEND_CONTRACT §8):
  - a **promoter** gets a cash commission (by default 20% for the first 6 months, then 10%)
  - a **regular user** gets free months
  - a rate change applies only to later payments; each commission row stores its rate
  - optional extra trial days for referred users; every number is super-admin configuration
- **Profile text follows the type:** promoters see the commission %, regular users see "ফ্রি মাস" and the free days earned.
- **`eslint .` is clean:**
  - `setError` is declared before use, and `accessRef` is updated in an effect
  - the remaining React Compiler false positive is annotated
  - an unused memo dependency is removed
- 253/253 tests pass; checked on the production build with a browser sale-save smoke test.

### Profile: user ID + referral code (UI-NOW / BE-LATER), 2026-11-23
- **Profile (settings) → "অ্যাকাউন্ট ও রেফারেল"** (`components/settings/AccountSection.tsx`):
  - the user ID and the user's own referral code, **each with a copy button**
  - the number of users who joined with the code and the total commission (from the server)
  - a **WhatsApp share** button with a ready message and link
  - **Before login exists, it explains and shows no ID or code.** Nothing is made up.
- **Sign-up: optional "রেফারেল কোড" field** (`AuthScreen`):
  - it's sent with Google and with OTP sign-up
  - an empty field never blocks sign-up; a mistyped one asks to fix or clear it
  - a shared link `/app?ref=CODE` pre-fills it
- **`lib/referral.ts`:**
  - code normalisation (case, spaces, Bengali digits)
  - link and share text
  - `REFERRAL_COMMISSION_RATE = 0.2`; the server's `commissionRate` wins when sent
- **`lib/auth.ts`:** `AuthUser.referralCode`, `referralStats`, and `SignUpOptions { referralCode }` on `signInWithGoogle` / `verifyOtp`.
- **`docs/BACKEND_CONTRACT.md` §8, Referral** (all server-side):
  - unique codes; accepted only when a new account is created; no self-referral
  - `referredBy` set once
  - a 20% commission ledger on every subscription payment, reversed on refund
  - the rate is super-admin configuration; `GET /me` returns the stats
- **Dev `/preview`** shows the section with sample values. Production returns 404 there.
- `tests/referral.test.ts` (8).

### Month + year on every date-filtered list, 2026-11-23
- **New `components/ui/PeriodFilter.tsx`:** one shared filter (`usePeriodFilter` + `<PeriodFilter>`) with আজ · সপ্তাহ · মাস · **অন্য মাস** · সব. Choosing "অন্য মাস" opens the month + year picker (`MonthYearPicker`), so you can pick any month back to the oldest record.
- **Used on** বিক্রি, কেনা, খরচ, Reports, and now **সব লেনদেন** (the ledger had no date filter before; it defaults to "সব", so nothing changes until you choose).
- The dashboard and party timeline keep their own month picker.
- **Checked at 360px:** no horizontal scroll. With five choices the month label is the short "মাস".
- `tests/period-filter.test.ts` (4).

### AP-8: incremental loading after a save, 2026-11-23
- **A save no longer reloads the whole khata.**
  - `db/changeTracker.ts`: a Dexie DBCore middleware on every khata database records the keys each write touches. It only records keys and never reads anything, so restore and clear stay fast (table hooks would read every row before a `clear()`).
  - `jomarkhataService.loadChanges()` re-reads just those rows with `bulkGet` and merges them with `lib/snapshot-merge.ts`. The merge produces exactly the order of a full read: date (or timestamp) descending, then id descending; plain tables in id order; rows without a date left out.
  - Tables that a save didn't touch keep the same array.
  - **Falls back to a full read** after:
    - a range delete or clear, or keys it can't see
    - switching between the demo and real khata
    - the first load, or a failed refresh
  - The app context calls `loadChanges` after each action. Startup, restore, clear, demo and seed still return a full `loadAllData`.
- **Measured** (production build, headless Edge, 360px, 4× CPU throttle):

  | | Refresh after a save | Save → visible |
  |---|---|---|
  | 20,000-sale khata | ≈1 s → **29–41 ms** | 1.42 s → **382 ms** |
  | Typical shop | 9 ms | 302 → **162 ms** |

  The 382 ms that remains is React recompute, not database reads.
- **Tests:** `tests/incremental-load.test.ts` (8) checks that, after each of 21 kinds of write (back-dated sale, edits, voids, stock, profile, reminder…), the merged data equals a full read. It also covers chained refreshes, kept array identity, clear/demo fallbacks and the merge order. `performance.test.ts` adds an AP-8 timing guard.
- `npm test` passes arguments through (`npm test -- tests/x.test.ts`).

### Dev dependencies: npm audit cleared, 2026-11-23
- **Removed `firebase-tools`:** an unused leftover dev dependency (no `firebase.json`; the app deploys to Vercel). Removing it cleared `tar`, `basic-ftp`, `path-to-regexp`, `csv-parse`, `glob`/`minimatch` and the rest of its tree.
- **Upgraded `vitest` 3.2 → 5.1.1** (with `@types/node` ^20 → ^22, which vitest 5 needs as a peer). This cleared `tinypool` (critical) and `@vitest/mocker`.
- **`npm audit`: 0 vulnerabilities** (was 23). Production was already at 0.
- **`npm test` now runs through `scripts/test.mjs`.** On Windows, a lower-case drive letter in the working directory (`d:\…`) makes Vitest 5 load its runner twice, and every file fails with `reading 'config'`. The wrapper starts Vitest from `D:\…` instead. Use `npm test`, not bare `npx vitest`, on Windows.
- 231 / 231 tests pass, and `tsc` is clean.

### On-page SEO + developer credit, 2026-11-23
- **Install requirements were already in place:** manifest plus 192, 512, maskable, apple-touch and favicon icons. Now covered by a test.
- **Metadata** (`lib/seo.ts`, `app/layout.tsx`):
  - `metadataBase`, a title template, a Bangla + English description and keywords, and a canonical link
  - **author / creator / publisher = Abdullah Ibne Ali**
  - Open Graph (`bn_BD`) and Twitter card with a new **1200×630 share image** (`public/og-image.jpg`, 65 KB) made from the owner's logo
- **`/robots.txt`:** allows the landing page and blocks `/app` and `/preview`. **`/sitemap.xml`** lists the landing page. **The `/app` pages are `noindex`**, because a shop's khata is private.
- **Landing page:**
  - schema.org **SoftwareApplication** JSON-LD with the developer as author (`<` is escaped)
  - footer credit: **"Developed by Abdullah Ibne Ali"**, linked to the portfolio when `NEXT_PUBLIC_DEVELOPER_URL` is set
- **New public env vars** (`.env.example`):
  - `NEXT_PUBLIC_SITE_URL` is optional; on Vercel it defaults to the production domain
  - `NEXT_PUBLIC_DEVELOPER_URL` is the portfolio link
- `tests/seo.test.ts` (6).
- **Verified on the production build:** robots.txt, sitemap.xml, the meta and OG tags, the JSON-LD Person, and `/app` returning `noindex, nofollow`.

### Own identity, month/year selector, WhatsApp help, compact connection dot, 2026-11-23
Owner request: the app must not look or read like another khata app.

**Changed: our own wording and layout**
- All wording now lives in one file, `lib/terms.ts`:
  - **পাওনা / দেনা** instead of পাবো/দিবো
  - **পাওনা-দেনা** instead of বাকির খাতা
  - বিক্রির / কেনার / খরচের **হিসাব** instead of "…র খাতা"
  - **টাকা আদায় / দেনা শোধ**
  - **মনে করান / আদায়ের দিন** instead of তাগাদা / পরিশোধের তারিখ
  - **লেনদেন লিখুন** instead of নতুন বাকি
  - **বিক্রি** instead of বেচা
- **Colours:** পাওনা is **green** (money will come to you) and দেনা is **red** (you have to pay).
- **Due Book list:**
  - tabs **সবাই / পাওনা / দেনা** (role moved into the filter panel)
  - each row has a colour bar and shows the last transaction date
  - the summary cards use plain sentences ("আপনি পাবেন" / "আপনাকে দিতে হবে") and act as filters
- **Party screen:**
  - a colour status card with a plain sentence ("রহিম আপনাকে ৳২,৪০০ দেবেন")
  - 4 round actions: **কল · মনে করান · আদায়ের দিন · এডিট**
  - a **timeline grouped by month** with each month's change, instead of a 3-column table
  - **one "লেনদেন লিখুন" button** instead of the red/green দিচ্ছি/নিচ্ছি pair
- **Entry form:** **four plain choices** in colour tiles: টাকা পেলাম (green), টাকা দিলাম (red), বাকিতে দিলাম (orange), বাকিতে নিলাম (purple).
  - They map to the same 4 service entry types; the real service confirms the balance and cash direction for each.
  - Auto-written notes are hidden in the timeline (`ownNote`); typed notes still show.
- **Display-only text** from the calculator and service default notes uses the new words. No logic changed.

**Added**
- **Month + year selector** (`MonthYearPicker`, `lib/months.ts`): ‹ মাস ▾ বছর ▾ ›, never in the future. Available on the dashboard summary, reports ("মাস বাছুন") and the party timeline.
- **WhatsApp help** (`lib/support.ts`): "সাহায্য দরকার? WhatsApp-এ লিখুন" with a ready message (shop name and app version, no money data), in the আরও menu and settings.
  - **It stays hidden until `NEXT_PUBLIC_SUPPORT_WHATSAPP` is set in Vercel.**
- **Header connection status:** only a **softly pulsing green dot** online (pure CSS keyframes, no library, respects reduced-motion) and a **Wi-Fi-off icon** offline. Hover or tap shows a tiny label.
- **সিঙ্ক অবস্থা** moved into the আরও menu.
- `tests/identity.test.ts` (12):
  - **bans the other app's labels anywhere in the UI and in service/calculator strings**
  - the four choices against the real service
  - months, including leap years and year steps
  - the support link is hidden until configured
  - the connection dot

**Verified on the production build:** new header dot and offline icon, the dashboard month picker, the পাওনা-দেনা list, party sentence + single action, the four-choice form; offline reload, tabs and an offline sale all still work.

### S13: performance, large-data fixtures, MVP acceptance, 2026-11-23
**Measured** on the production build with **4× CPU throttling**:
- **Typical shop** (2,000 sales, 500 parties): open 0.76 s, save → visible 302 ms, search 38 ms, 2k-row ledger 181 ms, restore 0.8 s.
- **Very large khata** (20,000 sales, 5,000 parties, a 2,003-row party ledger): open 1.9 s, search 44 ms, ledger 190 ms, restore 8.5 s, **save → visible 1.42 s (over budget; needs AP-8)**.
- **JS shipped:** landing 175 KB gzip, app 349 KB gzip.

**Fixes, made only where measurement showed a problem (plan 8.4)**
- **Long lists render 100 rows at a time** with "আরও দেখুন" (`components/ui/ShowMore.tsx`): party list, party ledger, all transactions, sales, purchases, expenses, stock.
  - Search with 5,000 parties: **337 → 44 ms**.
  - Opening a 2,003-row ledger: **2.4 s → 0.19 s**.
- **Dexie query cache disabled** (`cache: 'disabled'`). The app doesn't use liveQuery, and the cache cloned every written row.
  - Restoring a 20k-sale khata: **88 s → 8.5 s**.
  - A raw IndexedDB baseline (20k rows with 8 indexes in 2 s) confirmed the slowdown was in the library layer.
- **Opt-in timing log** (`lib/perf.ts`, `localStorage.jk_perf = '1'`) for actions, `loadAllData` and restore phases.

**Added**
- `tests/helpers/fixtures.ts`: a **test-only**, deterministic generator for a large khata with consistent books (balances, running balances, stock = Σ movements). It's never used by the app.
- `tests/performance.test.ts` (4):
  - **the 5k-party / 20k-sale khata restores through the validated path and passes every ledger invariant**
  - calculation timing guard (Node: balances 3 ms, period 5–18 ms, ledger 44 ms, search 10 ms)
  - guards that keep paging and the disabled cache in place
- `docs/REAL_DEVICE_TEST.md`: the owner's real-phone checklist (install, airplane mode, killed mid-form, back button, তাগাদা, oversell, backup → reinstall → restore, update prompt, speed).
- `docs/MVP_ACCEPTANCE.md`: feature status, approved changes, the performance table, honest limits, open decisions, sign-off.
- `ARCHITECTURE.md`: storage and testing sections updated (two databases, schema v3, read-only startup, outbox and sync, backup).

**Verified:** the full e2e set passed again on the production build after these changes (offline, navigation, first run, dues, forms, history, backup, sync).

**Needs owner approval:** AP-8 (incremental loading), only for very large khatas.

### S12 (rest): update prompt + install card, 2026-11-23
**Added / changed**
- **"নতুন আপডেট আছে" prompt:**
  - The service worker (`jk-shell-v4`) **no longer activates itself on install**. A new version waits until the owner taps **"আপডেট করুন"**, then activates and the page reloads, so the version never switches in the middle of a form.
  - A first install still activates immediately.
  - Code: `lib/pwa.ts`, `ServiceWorkerRegister` (watches `waiting`/`updatefound`, reloads only after the owner asked), `UpdateBanner`.
- **Install card** (`InstallCard`) on the dashboard (dismissible) and in settings:
  - Android/desktop Chrome: our own **"ইনস্টল করুন"** button using the captured `beforeinstallprompt`
  - iPhone Safari: Share → "Add to Home Screen" steps in Bangla
  - hidden once the app is installed
- Tests: `tests/pwa.test.ts` +3 (no auto-skipWaiting, update detection and reload-only-on-request, install prompt and iOS steps).

**Verified on the production build** (headless Edge at 360px):
- **the full e2e set passed:** offline (cache v4, 47 entries, offline reload and tabs, offline sale survives reload), navigation/back (no reloads), first run, Due Book, forms + AP-9, history, backup/restore, sync UI, and the fold at 360×640 (বেচা/কেনা end at 488 < 575)
- **real update flow:** with v4 active, `sw.js` was changed on the server → the new worker **waited** (not auto-activated) → the banner showed → tapping "আপডেট করুন" reloaded the page under the new worker → data intact

**Still needs a real phone:** the Android install, a cold start offline, and the iOS Add to Home Screen path. These are in the S13 checklist.

### S10: account screens, access policy, backend contract, 2026-11-23
UI now, backend later. AP-7 is designed only.

**Added**
- **Sign-in screen** (`AuthScreen`), opened from the welcome screen's "লগইন করুন":
  - Google first, plus a Bangladeshi mobile number with validation (Bengali digits, +88, spaces OK)
  - **with no backend, every attempt shows the honest "এখনও চালু হয়নি" message; no session and no OTP screen**
- **`AuthProvider` interface** (`lib/auth.ts`):
  - `noBackendAuthProvider` refuses every sign-in
  - the context exposes `auth: { status: 'local' }`, and no code path sets `authenticated`
  - also `normalizeBdMobile` and `formatAccountId` (JK-1234-5678, D29)
- **Access policy** (`lib/access-policy.ts`, D4):
  - after expiry: 7-day grace (full access with a banner), then **read-only**
  - **read-only blocks every write action in the context**, while view, search and backup export keep working
  - it never shows "active" past a known expiry, and **turning the phone clock back can't undo a server-seen expiry**
  - local mode has no subscription and is never restricted (D16)
  - a development-only override (`localStorage.jk_dev_access`) exists to test it
- **The `/preview` page is development only** (404 in production): OTP entry, logout guard (blocked while changes are pending; sync now / backup / cancel), and the claim flow (never auto-merges). Everything sits under a "প্রিভিউ — আসল যাচাই নয়" banner.
- **`docs/BACKEND_CONTRACT.md`:** the hand-off to `jomarKhata-be`. It covers:
  - Firebase-token auth and the server-generated account ID
  - tenant derived from the token, plus per-account local DB naming (AP-7 design)
  - `POST /sync/push`, idempotent by `opId`, plus the conflict rules and `GET /sync/pull` by cursor
  - claim and logout rules
  - `GET /subscription` with configurable trial and prices
- `tests/accounts.test.ts` (12).

**Verified e2e:**
- welcome → login screen; Google refuses honestly; an invalid mobile is rejected; a valid mobile still says not available, with no OTP screen
- read-only override: banner shown, saving blocked with the message, form stays open
- `/preview` renders in dev

### S9: outbox v2, sync engine (fake transport only), সিঙ্ক অবস্থা, 2026-11-23
AP-4 approved under D32.

**Added / changed**
- **Dexie v3 (additive):** two new `syncQueue` indexes (`status`, `opId`).
  - **Every existing outbox item is upgraded in place, never dropped.** Each item gets `opId` (idempotency key), `tenantId`, `baseRevision` (from the payload), `status`, `retryCount`, `lastAttemptAt` and `lastError`; all original fields are kept.
  - Restoring an older backup normalises its outbox the same way.
- **AP-4 gap fixed:** a void now also queues its linked changes (money movement void, due void, party, stock reversal, product), so a future server can replay it exactly.
- **Sync engine** (`lib/sync/engine.ts`), behind a `SyncTransport` interface:
  - **synced only when the server acknowledges it**
  - unacknowledged or failed items get `lastError` and are retried with exponential backoff and jitter
  - a conflict marks the item `needs_review`
  - items stuck in "syncing" after an app kill are recovered
  - **nothing is ever deleted**
- **Runner** (`lib/sync/runner.ts`): triggers on start, `online`, the tab becoming visible, and an interval; single-tab via the Web Locks API.
  - **`getSyncTransport()` returns null: there's no backend, so the app never starts it and nothing is sent.**
- **সিঙ্ক অবস্থা sheet**, opened from the online/offline pill:
  - "সব হিসাব এই ফোনে সংরক্ষিত" and "ক্লাউড ব্যাকআপ এখনও চালু হয়নি"
  - counts (pending / failed / needs review) and recent changes
- **Per-record badge** on every transaction detail: honestly **"ফোনে সংরক্ষিত"** until a server acknowledges it.
- The pending count now counts every non-synced status.
- Tests:
  - `tests/sync.test.ts` (11), using a fake server that is idempotent by opId: happy path, timeout + backoff retry, **lost acks → resent but applied exactly once**, conflict → needs_review, crash recovery, batch size, offline queueing, backoff curve, no transport in the app, honest wording
  - migration tests: real v2→v3 upgrade (fields kept, defaults added, baseRevision taken from the payload), schema lock v3, the AP-4 void test now asserts the fix

**Verified e2e:** IndexedDB is v3 in the browser; the pill opens the sync sheet; the record badge shows ফোনে সংরক্ষিত; a legacy v1 database still upgrades and shows the choice screen.

### S8: backup, restore & data safety, 2026-11-23
Approved under D32: AP-10 and AP-11.

**Added**
- **Backup file v2** (`lib/backup.ts`):
  - format, version, app/db version, shop name and time
  - per-table counts
  - **SHA-256 checksum**
  - **every table, including the sync outbox and history**, which closes the old S0 gap
  - an **optional password**: AES-GCM 256 with a PBKDF2-SHA256 key (210k iterations) via WebCrypto; the file then holds no readable shop data
- **Restore** (`restoreBackup`):
  1. parse, decrypt and check the version
  2. validate every record's shape
  3. verify the checksum
  4. check referential integrity (sale/purchase → party, due → party, money movement → source, stock movement → product)
  5. preview with counts
  6. **save an automatic safety copy of the current khata on the phone**
  7. **apply in ONE Dexie transaction**: all or nothing
  - It replaces the khata and never merges. A different shop name needs an extra tick.
  - **Old v1 backups still restore** (with a note; the outbox starts empty).
  - Demo mode refuses restore.
- **Restore from the welcome screen:** a new phone or reinstalled app can bring the khata back from a file. Until cloud sync exists, this is the only recovery path (D27).
- **খাতা খালি করুন:** keeps the shop profile and removes everything else.
  - It offers a backup download first and needs **typed confirmation ("খালি")**.
  - It saves a safety copy and adds a history entry.
- **The safety copy** can be downloaded from settings.
- **Backup reminder** on the dashboard when there are records and no backup for 7 days (`lib/backup-reminder.ts`). The last backup time shows in settings.
- **`navigator.storage.persist()`** at startup; the status shows in settings.
- **Plain Bangla storage errors** (`lib/errors.ts`): quota full or database won't open. **Every context action is wrapped**, so forms stay open with the input kept.
- `components/settings/BackupSection.tsx` and `RestoreFlow.tsx` (shared by settings and welcome).
- Tests:
  - `tests/backup.test.ts` (13): round trip to a new device (every table identical, books balance), password right/wrong, tampered file rejected with nothing changed, broken links rejected, junk rejected, v1 restore, **mid-restore failure rolls back completely**, safety copy, demo refused, clear khata
  - `tests/backup-ui.test.ts` (8)
  - updated export tests in migration-preservation

**Verified e2e** (360px):
- real shop → sale ৳৪,৩২১ → reminder shown → backup downloaded (v2, checksum, contains the sale)
- clear stays disabled until "খালি" is typed → 0 sales, safety copy offered
- restore the file → preview "যাচাই হয়েছে" → the sale is back
- **a brand-new browser restores from the welcome screen**

### S7: corrections & history, 2026-11-23
AP-6 approved under D32.

**Added / changed**
- **পরিবর্তনের ইতিহাস** (previously "অডিট ইতিহাস"):
  - every entry carries an action badge (তৈরি / সংশোধন / বাতিল)
  - **edits show before → after for each changed field**: মোট, টাকা, ছাড়, জমা, বাকি, পণ্য, মাধ্যম, তারিখ, পার্টি, খাত, বিবরণ, নোট
  - the diff comes from the stored snapshots via `lib/audit-diff.ts`, a pure function; broken snapshots show nothing rather than crash
- **AP-6: optional edit reason.**
  - `editSale`, `editPurchase`, `editDueEntry` and `editExpense` take an optional `reason`, stored trimmed on the audit entry. Without one it stays `null`, as before.
  - All 4 edit forms have "সংশোধনের কারণ (ঐচ্ছিক)".
- **Plain wording:** "বাতিল (Void)" → "বাতিল করুন". The void dialog now says the entry isn't deleted and stays in the history marked বাতিল. The ledger hint and settings copy are updated too.
- **A failed void shows an error toast** and keeps the dialog open; it never fails silently.
- **After an edit you return to the detail sheet:** edit sheets carry `returnTo`, and `closeSheet` goes back to it within the same history entry.
- `tests/history.test.ts` (9).

**Verified e2e:** sale ৳500 → detail → edit to ৳650 with a reason → saved → back on the detail, and the history shows সংশোধন, the reason and ৫০০ → ৬৫০.

### AP-9 fixed: no stock clamp, oversell allowed with a warning (D33), 2026-11-23
**Release blocker D20 cleared.**

**What was wrong**
- Four service paths clamped `stockQty` at 0 while the stock movement recorded the full quantity, so product stock and its history disagreed:
  - create sale
  - edit sale
  - edit purchase
  - void purchase
- Reproduced in the browser: selling 999 against stock 18 left stock at **0** instead of **−981**.

**Fix (owner policy D33)**
- Those 4 clamps are removed. Stock may go negative, and **`stockQty` always equals the sum of its stock movements.**
- The sale form already warns before saving (S6). The stock screen shows negative stock in red: **"স্টক মাইনাস — কেনা লিখুন"**.
- Unchanged:
  - **opening stock** at product creation is still ≥ 0 (input validation)
  - **manual stock adjustment** still floors at 0 but records the actual applied delta, so it stays consistent

**Tests**
- The characterisation test was replaced with 3 tests:
  - oversell gives −3 with the movements matching
  - a later purchase restores stock correctly
  - a mixed sequence of sale edit, purchase, purchase void and sale void passes through negative stock and stays consistent
- **The stock invariant in `assertLedgerInvariants` is now always on**, so every accounting test checks `stockQty == Σ movements`.
- 154/154 tests pass.

**Existing data:** products already clamped by the old code keep their stored value; nothing is rewritten. New activity is exact from now on.

### S6: sale, purchase and expense forms, 2026-11-23
**Added / changed**
- **A date field on every entry form** (sale, purchase, expense, due), shown as `dd/MM/yyyy` with the left calendar icon.
  - Defaults to today. Backdated entries keep their day.
  - Editing without changing the day keeps the original timestamp (`dateInputToIso` in `lib/format.ts`).
- **Sale:**
  - **discount is available on fully paid sales too**, with a "মোট − ছাড় = …" line
  - partial payment shows "বাকি থাকবে ৳X"
  - **product mode lets you type the quantity (decimals like 2.5 kg) and edit the unit price** per chosen item
  - **a non-blocking over-stock warning** (D33)
- **Purchase:** typed quantity and editable purchase price in product mode, plus the date. There's no discount, because the purchase service has none; a service change wasn't wanted for it.
- `tests/forms.test.ts` (9): date helper, form wiring, discount on a paid sale (real service: no due, cash = total), backdated sale/purchase/expense counted on their day, decimal quantity.

**Verified e2e:** a product sale of 999 against stock 18 shows the warning and still saves; discount works on a paid sale; the date field is present.
- **This also reproduced AP-9 in the browser:** stock went 18 → **0** instead of −981. Fixed in the next commit.

### S5: simpler Due Book, role-aware due form, searchable party picker, 2026-11-23
**Added / changed**
- **Due list:**
  - compact পাবো/দিবো summary, with **search right below it** (name or mobile, Bengali digits OK)
  - one row with the role tabs, a filter icon (শুধু বাকি আছে + sort) and a new-party button
  - a sticky **"নতুন বাকি"** button above the bottom bar
- **Party detail:**
  - name, role, mobile, and a big balance that always says **পাবো / দিবো**
  - **কল করুন**, plus **তাগাদা পাঠান** with WhatsApp (`wa.me`, Bangladeshi number normalised), SMS (`sms:` with prefilled body) and copy as a fallback. The result message is honest: "WhatsApp খোলা হয়েছে — বার্তা পাঠানো হলো কিনা সেখানে দেখে নিন".
  - payment-date row
  - readable ledger rows: দিয়েছি/নিয়েছি amount, and a running balance that carries the word
  - sticky **দিচ্ছি / নিচ্ছি** buttons
- **Role-aware due form:**
  - From a party screen there's no picker; দিচ্ছি or নিচ্ছি is preset.
  - **"টাকা দিয়ে / শুধু বাকিতে"** toggle, with a role-based default.
  - A plain-Bangla explanation line, a **"এরপর: পাবো ৳X" preview**, and a **date field** for backdated entries.
  - **These map to the same 4 service entry types (`lib/dues.ts`). No service change.**
- **`PartyPicker`** (shared) replaces the dropdowns in the due, sale and purchase forms.
  - Search by name or mobile; shows at most 30 rows (fast with thousands of parties).
  - Add a new party inline; "নগদ ক্রেতা / নগদ সরবরাহকারী" is the empty choice where allowed.
  - The old inline-create code in the sale/purchase forms was removed.
- `lib/dues.ts`: pure helpers (mapping, search normalisation, WhatsApp number, reminder text).
- `tests/dues.test.ts` (8):
  - all 4 mappings, both ways
  - **the real service confirms the direction of the balance and cash change for each combination**
  - backdated date
  - search, including **5,000 parties in under 100 ms**
  - labels, WhatsApp number, reminder text

**Verified e2e** (360px):
- search narrows the list
- party detail → তাগাদা panel with a valid `wa.me` link
- নিচ্ছি: no picker, explanation, preview; saved, পাবো ২,৪০০ → ২,৩০০
- back → list
- নতুন বাকি → search the picker → choose → choices shown
- no page reload

### S4: Dashboard above the fold, 2026-11-23
**Changed**
- **New mobile order (plan 3.1):**
  1. Compact hero: হাতে ক্যাশ with a বিকাশ · নগদ · ব্যাংক line, then a **পাবো / দিবো** row (taps open the বাকির খাতা).
  2. **বেচা / কেনা** big buttons.
  3. 4 quick actions (বাকি আদায়, খরচ, পরিশোধ, স্টক).
  4. আজ/মাস 2×2 summary.
  5. খাতা (the 4 book tiles).
  6. Recent transactions.
- **Desktop:** two columns (actions + summary on the left, recent transactions on the right).
- **Removed the duplicate "আপনার ব্যবসার জন্য" grid (plan 3.2).** পার্টি, রিপোর্ট and সেটিংস are in the আরও menu. The 4 খাতা book tiles stay on home, because the owner made those icons for it.
- `tests/dashboard.test.ts` (3): section order, no duplicate grid, compact hero.

**Verified:** at **360×640**, বেচা/কেনা end at **470px**, above the bottom bar at 575px, even with the demo banner showing. No page errors.

**Not changed:** calculations and services. Same data, new layout.

### S3: first run, separate demo khata, shop setup, 2026-11-23
Approved under D32: AP-1, AP-2 and AP-3.

**Added**
- **Dexie v2, additive (AP-3):** a new `appMeta` table (`workspace`, `prefs`). Every v1 table and index is unchanged. Existing v1 databases upgrade in place with every row kept (tested).
- **Separate demo database `jomarkhata_demo` (AP-2).**
  - `getJomarkhataDb()` returns the real or the demo DB depending on the active mode, which is remembered in the real DB's `appMeta.prefs`.
  - Demo work never touches the real khata or its outbox.
- **No auto-seed (AP-1):** a fresh device shows the Welcome screen.
  - **"আমার খাতা শুরু করুন"** opens the shop setup form, which starts an **empty** khata. Only the shop name is required; mobile is validated in Bangladeshi format (Bengali digits OK); opening balances are optional.
  - **"আগে ডেমো দেখুন"** opens the demo khata, with a banner and an "আসল খাতায় যান" button.
- **Existing installs (D15):** data from an older build triggers a choice screen.
  - **"আমার ব্যবসার হিসাব"** keeps every row exactly as it is.
  - **"ডেমো হিসাব"** **moves** the data into the demo DB: copy → verify counts → only then clear the real DB.
  - Startup itself is **read-only** (`bootstrap()`) and never writes, seeds or deletes.
- **Settings:** "ডেমো রিসেট" exists **only inside demo mode** and resets only the demo DB. The real khata offers "ডেমো খাতা দেখুন" instead.
- New service functions: `bootstrap`, `createShop`, `keepLegacyAsMine`, `moveLegacyToDemo`, `enterDemo`, `exitDemo`, `isValidBdMobile`.
- New screens: `ShopSetupScreen`, `LegacyChoiceScreen`; the Welcome screen gets start + demo actions. The dev-only `?preview=welcome` is removed.
- `tests/first-run.test.ts` (20).

**Fixed (known risks closed)**
- `resetDemoData` used to wipe user-entered records. It now refuses in the real khata.
- A fresh device used to be auto-seeded with demo data mixed into the real khata.

**Verified e2e** (headless Edge at 360px):
- fresh device → welcome → validation → setup → empty dashboard with ৳৫,০০০ cash → survives reload
- demo in/out with a separate `jomarkhata_demo` DB
- a raw v1 database written like the old build → choice screen → keep → old shop dashboard

**Note for testers:** phones that used the earlier preview will see the choice screen once.

### S2: app shell & navigation, 2026-11-23
**Added**
- **Bottom bar (D2):** হোম · বাকি · **[+]** · লেনদেন · আরও.
  - **"+"** is a raised blue button that opens a quick-add sheet: বেচা, কেনা, বাকি আদায়, পরিশোধ, খরচ.
  - **"আরও"** opens a menu with every other screen. With the tabs, every screen is reachable in at most 2 taps.
- **Top bar:** home shows the greeting. Other screens show a back button and the screen title (the party name inside a party ledger). An **online/offline pill** (`hooks/use-online.ts`) shows on every screen; tapping it says plainly that everything is saved on this phone and the cloud isn't on yet.
- **Android back button:** screens, party detail and sheets push history entries.
  - Back closes a sheet first, then leaves the party, then returns to the previous screen.
  - From home, back exits the app as usual.
  - Opening a screen from the আরও menu replaces the sheet's entry, so there are no dead back presses.
- **Unsaved-form guard:** typing in any sheet marks it unsaved (a native `input` listener in `ModalSheet`).
  - Back, ✕ or tapping outside then asks: "লেখা তথ্য বাদ দেবেন?"
  - After a successful save the guard clears, so there's no prompt.
- `components/layout/navigation.ts` (titles + আরও items), `NavSheets.tsx` (quick-add + আরও), `lib/sheet-guard.ts`.
- `tests/navigation.test.ts` (8).

**Fixed while building**
- **Next.js App Router reloads the page on popstate when a history entry lacks its `__NA` marker.** Every entry now keeps Next's keys (`pushEntry` / `replaceEntry`), and the first entry is tagged after Next writes it. A test checks that no other history writes exist.

**Verified** (headless Edge at 360px, with a reload detector):
- tab → back → home
- আরও → স্টক → back → home
- typed sale → back → prompt → cancel keeps the form → confirm closes it
- an untouched form closes without asking
- saving closes the form without a prompt
- **no page reload in the whole run**

**Not changed:** service, accounting, Dexie.

### L1: landing page, app moves to /app, 2026-11-23
Owner decision D34: landing at `/`, app at `/app`.

**Added**
- The `/` landing page (`components/landing/LandingPage.tsx`) is static and Bengali-only. Sections: header, hero (2 CTAs), trust strip, 8 feature tiles with the owner's icons, 3 steps, install instructions (Android/iPhone), FAQ, final CTA, footer.
- **Only true claims.** No cloud, sync, encryption, prices, counts or testimonials. The FAQ says plainly that data lives only on the phone for now. There's no "login-free" promise either (D26).
- `StandaloneRedirect`: phones that installed earlier (start_url `/`) jump straight to `/app`.
- `docs/CODEMAP.md`: a one-page map for anyone starting on the code.
- `tests/landing.test.ts` (7): routing split, the database opens only under `/app`, CTAs, honest-claims guard.

**Changed**
- The app moved to `/app`. `JomarkhataProvider` moved from the root layout to `app/app/layout.tsx`, so the landing page never opens IndexedDB or seeds demo data.
- Manifest `start_url` is now `/app`; `id` stays `/`, so existing installs update in place.
- Service worker `jk-shell-v3`:
  - precaches `/app`
  - offline navigation under `/app` falls back to the cached app, everything else to `/`
- Service-worker registration also caches the app's scripts when the first visit is the landing page.

**Verified** (production build, headless Edge at 360px):
- Landing renders with no errors at 360px and 1280px.
- Offline `/app` e2e passed: all tabs, plus an offline sale that survives an offline reload.
- **Landing-first visit, then offline `/app`, renders the dashboard.**

### Brand: owner's logo and 19 feature icons, 2026-11-23
**Added**
- `public/icons/features/*.svg`: the owner's 19 colourful icons. The source files were each a **whole traced icon sheet** cropped by `viewBox` (~105–165 KB each, 2.4 MB in total). Paths outside each icon's viewBox were removed: **266 KB total, pixel-identical render** (verified by canvas diff, max difference 0).
- `components/ui/AppIcon.tsx`: typed `AppIcon` (name list `APP_ICONS`). `FeatureIcon` sizes `<img>` icons larger than line icons.
- The Dashboard uses the custom icons (বেচা, কেনা, quick actions, খাতা সমূহ, business tools, recent transactions). Bottom-nav icons (`nav-home`, `nav-transactions`, `add-plus`, `cashbox`) are ready for S2.
- The real logo replaces the "জ" placeholder (top bar, desktop sidebar, welcome screen): `public/brand/logo-mark.png` (128 px).
- PWA icons regenerated from the owner's 3072 px master: `icon-192`, `icon-512`, the owner's maskable 512 (content within the safe zone), opaque `apple-touch-icon` (180), `favicon.ico` (16/32/48).
- `public/brand/logo-horizontal.webp`: the horizontal logo, cropped to the content (was 16:9 with large empty margins), 1200×551, 42 KB. For the landing page and marketing.
- `vercel.json`: pushes to the `dev` branch don't deploy; only `main` deploys.
- README: feature list, codebase overview, security and data notes, branch workflow.

**Changed**
- Service worker `jk-shell-v1` → `jk-shell-v2` (old caches held the placeholder icons cache-first) and it now precaches the logo and all feature icons, so they show offline on screens not visited yet.

**Not used:** `logo-mark.svg` (10.9 MB). It's two embedded raster images inside an SVG wrapper, not a vector, so it gives no benefit over the PNG.

**Tests:** +4 (icons precached, icon files are small real vectors, no stray icons, logo files exist and are web-sized). 100/100.

### S12 (core) pulled forward: installable PWA + offline app shell, 2026-11-23
Owner needed to demo installing on a phone and using it offline today.

**Added**
- `app/manifest.ts` → `/manifest.webmanifest`: name জমারখাতা, standalone, portrait, theme `#4664E0`, background `#F5F7FE`, icons 192, 512 and maskable 512.
- `public/icons/*`: **temporary placeholder icons** (blue gradient "জ"). They'll be replaced by the owner's final logo with the same file names.
- `public/sw.js`, the service worker for the offline app shell:
  - **Pages:** network-first, with a cached fallback when offline.
  - **Hashed `/_next/static` assets and icons:** cache-first.
  - **Only same-origin GET requests are handled. It never touches IndexedDB or business data.** Old caches are removed on activate.
  - The first page load sends its resource list so the app works offline after **one** visit.
- `components/pwa/ServiceWorkerRegister.tsx`: registers the worker in **production builds only**, so dev keeps hot reload.
- `app/layout.tsx`: application name, Apple web-app meta, icons.
- `tests/pwa.test.ts` (6): manifest fields and icon files, service-worker rules (same-origin GET only, no IndexedDB/API caching, navigate fallback, cache cleanup), production-only registration.

**Verified end-to-end** (production build, headless Edge at 360px, `localhost`):
- The manifest is linked and the service worker activates; 15 entries cached after the first visit.
- **Offline reload renders the dashboard.** All 5 bottom-nav tabs work offline.
- **A sale recorded offline (৳777) is saved and still there after an offline reload.** Cash moved 16,540 → 17,317.
- No page errors.

**Not yet done (rest of S12):** a custom install-prompt UI, an "update available" prompt, and a **real Android phone test over HTTPS (Vercel Preview)**.

### S1 revision 3: Blue redesign from the owner's reference (D24), 2026-11-23
**Changed (visual only; no accounting, schema or service-behaviour change)**
- **Theme:** Royal Blue `#4664E0` on a light lavender canvas `#F5F7FE`, a blue gradient (`#4C6BE6 → #3F5BD9 → #3448BE`), and soft blue-tinted card shadows. **The amber and emerald accents were removed.** New `success` green for money in. `themeColor` is blue.
- **Top bar:** colourful blue gradient with decorative shapes, a white logo tile, the greeting "আসসালামু আলাইকুম," and the shop name, plus translucent icon buttons.
- **Multicolour feature tiles (`FeatureIcon`):**
  - 10 families with tokens `--color-tile-*`.
  - Applied to the Dashboard quick actions, খাতা সমূহ, ব্যবসার টুলস, the কেনা button and recent-transaction icons.
  - Same family = same colour.
- **Packaged controls instead of browser defaults (shadcn pattern):**
  - `select.tsx` (Radix Select) replaced all 9 native `<select>` elements.
  - `segmented.tsx` (Radix ToggleGroup) replaced all hand-made tab and toggle bars: 7 period/filter bars, the Dues role tabs, the Sale/Purchase mode toggles, the paid/due toggles, the stock add/remove toggle and the party role toggle.
- **Welcome illustration** is now multicolour (new decorative token `--color-highlight` `#FFC94D`).
- **Hero and labels on blue** use full white (no faded white), for contrast.

**Added dependencies (owner-requested):** `@radix-ui/react-select`, `@radix-ui/react-toggle-group`. They're bundled with the app and work offline; `npm audit --omit=dev` = 0.

**Tests:**
- New palette and 23 contrast pairs.
- New checks: all 10 tile families are ≥3:1, the old amber/emerald are gone, there are no native `<select>` elements, and there are no hand-made active-tab ternaries.
- The gradient is used on the hero and the top bar.
- 90 tests in total.

### S1 revision 2 — Lighter amber + gradient (owner decision D23) — 2026-11-23
**Changed (visual only)**
- Primary lightened `#E9A23B` → **`#F5BC5C`**; secondary `#FCEBCB` → `#FDF0D6`; hover `#EDA645`, deep `#E49A33`; new `--color-primary-light` `#FAD48A`. Text on amber gets more readable (9.6:1).
- **New utility `bg-primary-gradient`** (light → amber → deeper amber, 135°). It's applied to 35 main surfaces: the hero card, primary CTAs and the `Button` primary variant, sheet submit buttons, logo tiles, header buttons and the welcome CTA. Hover is `brightness(0.97)`. Small tabs, toggles, chips and toasts stay flat amber.
- `themeColor` → `#F5BC5C`.

**Tests**
- Palette updated, plus contrast for text on the gradient start. The white-text guard now also covers gradient surfaces. New check that the gradient utility exists and the hero uses it. 88 tests.

**Dev note:** after editing theme tokens in `globals.css`, restart `npm run dev` with `.next/dev` cleared. Turbopack's running Tailwind cache kept serving the old token values twice in this step (the production build was unaffected).

### S1 revision — Amber main colour, emerald accent (owner decision D22) — 2026-11-23
**Changed (visual only; no accounting, schema or service-behaviour change)**
- **Tokens:**
  - `--color-primary` is now **Amber `#E9A23B`**; `--color-accent` is now **Deep Emerald `#145C46`**; secondary is Soft Amber `#FCEBCB`.
  - New `--color-on-primary` `#2B1D05` (text on amber, 7.6:1) and `--color-primary-ink` `#8A5A00` (amber as text or outline, ≥5:1).
  - The browser `themeColor` is now amber.
- **Class migration:**
  - 53 `text-white` on amber fills → `text-on-primary`; 82 `text-primary` → `text-primary-ink`; 47 stand-alone `border-primary` → `border-primary-ink`.
  - The hero card children were converted by hand.
  - Conditional buttons (the due form submit, the confirm dialog) now carry their text colour per branch.
- **Warnings keep their warm colour:** former amber-accent uses (low stock, unknown cost, supplier payable, the purchase-due toggle) moved to the `warning` tokens.
- **Focus ring** uses `primary-ink`.
- **Removed:** the temporary `?theme=amber` preview override and its switch.

**Tests**
- `design-system.test.ts`: updated palette and contrast pairs (now 22 pairs). New guards: **no white text on an amber fill** and **no amber used as text** (bare `text-primary` banned). 37 tests.

### S1 — Design system foundation — 2026-11-22
**Changed (visual only; no accounting, schema or service-behaviour change)**
- **Colour tokens:** `app/globals.css` `@theme` holds the owner palette (Warm Ivory `#F7F5EF`, Deep Emerald `#145C46`, Soft Sage `#DCECE4`, Amber `#E9A23B`, Soft Red `#FCE7E5`, White cards) plus contrast-verified supporting tokens.
- **All 903 hardcoded hex colours replaced by tokens** (884 in 21 files; 19 removed with the font switcher). The only literal left is the browser `themeColor`.
- **Type scale** raised for mobile (13 / 15 / 16 / 18 / 21 / 25 / 32 px) through the theme, so every screen got larger text at once. All `text-[11px]` / `text-[10px]` became `text-xs` (13px). The body weight is 500.
- **Cards** now carry a visible 1px outline plus a soft shadow (`shadow-card`). Focus rings use the primary colour.
- **Font:** a single generic font, **Noto Sans Bengali** (variable). Hind Siliguri, Plus Jakarta Sans, the 5 candidate fonts and the dev `FontSwitcher` were removed.
- **Wording (D10):** cash is "ক্যাশ" (হাতে ক্যাশ, আজ ক্যাশ এসেছে/গেছে, শুরুর ক্যাশ). "নগদ" now means only the Nagad wallet, with "(MFS)" dropped. The payment channels read ক্যাশ · বিকাশ · নগদ · ব্যাংক. **The walk-in labels "নগদ ক্রেতা" / "নগদ সরবরাহকারী" are unchanged** (AP-12 rejected).
- **The due-reminder date field** now displays dd/MM/yyyy with a left calendar icon (`DateInput`).

**Added**
- Shared components: `Button`, `Card`, `AmountWithState`, `StatusBadge`, `Banner`, `DateInput`.
- `onboarding/WelcomeScreen` (first page when not logged in, modelled on the reference theme) with an original token-only SVG illustration. In S1 it's a **development preview only** (`/?preview=welcome`); it's wired to the first run in S3. "লগইন করুন" only explains that accounts aren't available yet, with no fake login.
- `lib/format.ts`: `toDateInputValue()` and `formatDateInputDisplay()` (dd/MM/yyyy, Bengali digits).
- `tests/design-system.test.ts` (32 tests): no raw hex, the exact owner palette, WCAG contrast for 20 token pairs (plus proof that the forbidden pairs fail), the card outline, no px font sizes, the single font with the switcher gone, the D10 wording, the "নগদ ক্রেতা" label unchanged, and the date display format.

**Fixed during S1**
- `--color-ink-subtle` darkened from `#6B756F` to `#626C66`. The new contrast test showed 4.38:1 on ivory; it's now 5.0:1, and at least 4.6:1 on every background.

### S0 — Safety net (tests only, no app behaviour change) — 2026-11-22
**Added**
- Vitest and fake-indexeddb (dev dependencies). Scripts: `npm test` (`vitest run`) and `npm run typecheck` (`tsc --noEmit`).
- `tests/helpers/app.ts`: boots the real Dexie DB, service and calculator on an isolated in-memory IndexedDB. A same-storage reboot simulates an app restart, reload or PWA relaunch.
- `tests/helpers/invariants.ts`: cross-table accounting invariant checker.
- **49 tests in 4 files:**
  - `financeCalculator.test.ts` (11): period bounds, all-time balances, period flows, honest profit, running balances.
  - `service.sales-purchases.test.ts` (14): sale and purchase create/edit/void, credit guard atomicity, stock, invoice numbering.
  - `service.dues-expenses.test.ts` (11): parties and opening dues, all four due entry types, edit/void, the sale-sourced-due guard, expenses.
  - `migration-preservation.test.ts` (13): schema lock (DB name, version, tables, indexes); every record (customers, suppliers, sales, purchases, dues, money, stock, audit, outbox) is identical after restarts; data written by an older build opens unchanged; additive v2 migration harness; backup completeness.
- Characterisation tests that document current behaviour flagged in the plan (not fixed): AP-9 stock clamp, demo auto-seed and `resetDemoData` wiping user data, the backup omitting outbox items, and voids not queueing child outbox ops (AP-4).

### Repository setup — 2026-11-22
**Changed**
- This folder is now its own git repository (the backend will be a separate repository).
- `.gitignore`: secrets, build output and all AI-tool / coding-agent artifacts are ignored.
- `next.config.ts`: removed the tool-specific webpack HMR block and the unused remote-image allowance; disabled `AGENTS.md` auto-generation.
- `package.json`: renamed to `jomarkhata-fe`; removed the unused `@google/genai` dependency.
- `README.md` and `.env.example` rewritten for this project.

### Pre-plan fixes — 2026-11-22
- Dev server startup on Next 16 (`turbopack: {}`) and LAN phone access (`allowedDevOrigins`).
- Dev-only font switcher (`components/FontSwitcher.tsx`), to be removed in S1 (font decision: Hind Siliguri).
