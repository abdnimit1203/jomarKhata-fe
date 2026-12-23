'use client';

/**
 * Admin panel language: বাংলা ⇄ English (owner, 2026-11-25; the admin panel only — the shop app
 * stays Bangla). Strings are written in Bangla in the components and wrapped in tr('…'); in English
 * mode they are looked up here (anything missing simply stays Bangla, so nothing breaks).
 * Choice is per browser (localStorage).
 */
import { useCallback, useSyncExternalStore } from 'react';

export type AdminLang = 'bn' | 'en';
const KEY = 'jk_admin_lang';
const EVENT = 'jk:admin-lang';

const EN: Record<string, string> = {
  // delete a user (2026-12-23)
  'লক করুন': 'Lock',
  'ইউজার একদম মুছে ফেলা': 'Delete this user for good',
  'লগইন, খাতা, পেমেন্ট সব যাবে। আর ফেরানো যাবে না।': 'Login, khata and payments all go. It cannot be undone.',
  'লক করলে নতুন কিছু লিখতে পারবে না, আগের হিসাব দেখতে পারবে।': 'A locked user cannot write anything new but can still see the khata.',
  'শেষ ধাপ: আইডি লিখুন': 'Last step: type the ID',
  'একদম মুছে ফেলবেন?': 'Delete for good?',
  'এগুলো চিরতরে মুছে যাবে:': 'This is deleted forever:',
  'লগইন (Firebase)। এই অ্যাকাউন্টে আর ঢোকা যাবে না।': 'The login (Firebase). Nobody can sign in to this account again.',
  'অনলাইনের খাতা': 'The online khata',
  'এন্ট্রি, আর সব আগের কপি': 'entries, and all earlier copies',
  'অনলাইনের খাতা ও সব আগের কপি': 'The online khata and all earlier copies',
  'পেমেন্টের রেকর্ড': 'Payment records',
  'আপনার আয়ের হিসাব থেকেও এটা কমে যাবে।': 'Your income figures drop by this too.',
  'পেমেন্ট ও মেয়াদের রেকর্ড': 'Payment and subscription records',
  'রিপোর্ট, ছবি, ফোন নম্বর ও আপনার নোট': 'Reports, photo, phone number and your note',
  'আর ফেরানো যাবে না। একই ইমেইলে সে আবার নতুন অ্যাকাউন্ট খুলতে পারবে, নতুন ট্রায়ালসহ। কাউকে আটকাতে চাইলে লক করুন।': 'It cannot be undone. The same email can open a new account again, with a new trial. To stop someone, lock them.',
  'না, শুধু লক করুন': 'No, just lock',
  'বুঝেছি, পরের ধাপ': 'Understood, next step',
  'নিশ্চিত হতে আইডির শেষ ৪টা সংখ্যা লিখুন:': 'To confirm, type the last 4 digits of the ID:',
  'মোছা হচ্ছে…': 'Deleting…',
  'চিরতরে মুছে ফেলুন': 'Delete forever',
  'না, থাক': 'No, keep it',
  'মোছা যায়নি।': 'Could not delete.',
  // one user, users list, dashboard (2026-12-23)
  'ভুল হলে পুরোনো কপি ফেরত দিন': 'Bring an older copy back after a mistake',
  'আমার নোট': 'My note',
  'শুধু অ্যাডমিন দেখে। ইউজার কখনো দেখবে না।': 'Only the admin sees it. The user never does.',
  'যেমন: ফোনে কথা হয়েছে, আগামী মাসে টাকা দেবেন': 'e.g. talked on the phone, will pay next month',
  'নোট রাখুন': 'Save note',
  'নোট রাখা যায়নি। আবার চাপুন।': 'Could not save the note. Tap again.',
  'তথ্য': 'Info',
  'হিসাব': 'Khata',
  'রেফারেল': 'Referral',
  'আইডি কপি হয়েছে': 'ID copied',
  'আইডি কপি করুন': 'Copy ID',
  'প্রচারক': 'Promoter',
  'নম্বর নেই': 'No number',
  'মোট দিয়েছেন': 'Total paid',
  'শেষ': 'last',
  'এখনো টাকা দেননি': 'Nothing paid yet',
  'ইউজারের তথ্য': 'User details',
  'পরিচয় ও ব্যবহার': 'Identity and use',
  'অ্যাকাউন্ট বন্ধ আছে': 'Account is blocked',
  'অ্যাকাউন্ট চালু আছে': 'Account is active',
  'বন্ধ করলে নতুন কিছু লিখতে পারবে না, আগের হিসাব দেখতে পারবে।': 'A blocked user cannot write anything new but can still see the khata.',
  'অ্যাকাউন্ট চালু হয়েছে।': 'Account activated.',
  'অ্যাকাউন্ট চালু করবেন?': 'Activate this account?',
  'অ্যাকাউন্ট বন্ধ হয়েছে।': 'Account blocked.',
  'অ্যাকাউন্ট বন্ধ করবেন?': 'Block this account?',
  'মেয়াদ বাড়ান': 'Extend',
  'বাকি থাকা দিনের পরে যোগ হয়।': 'Added after the days that are left.',
  'অন্য সংখ্যা, যেমন 45': 'Other number, e.g. 45',
  'টাকা পেলে লিখে রাখুন (ঐচ্ছিক)': 'Got money? Note it here (optional)',
  'নোট': 'Note',
  'এরপর উপরের দিনের বাটন চাপুন, দুটো একসাথে জমা হবে।': 'Then tap a days button above; both are saved together.',
  'নির্দিষ্ট তারিখ বা এখনই শেষ': 'Exact date, or end now',
  'তারিখ ঠিক করা হয়েছে।': 'Date set.',
  'মেয়াদ শেষ করা হয়েছে।': 'Subscription ended.',
  'এখনই মেয়াদ শেষ করুন': 'End it now',
  'মেয়াদ ও টাকার ইতিহাস': 'Subscription and money history',
  'রেফারেলের ধরন বদলানো হয়েছে।': 'Referral type changed.',
  'পেমেন্ট ফেরত': 'Payment revoked',
  'আজ খুলেছে': 'Opened today',
  '৭ দিনে শেষ': 'Ends in 7 days',
  '৩০ দিনে শেষ': 'Ends in 30 days',
  '৭ দিন খোলেনি': 'Quiet for 7 days',
  'নাম, ফোন, দোকান, ইমেইল বা আইডি': 'Name, phone, shop, email or ID',
  'লেখা মুছুন': 'Clear',
  'কোন নিয়মে সাজানো': 'Order',
  'সাজানো: নিজে থেকে': 'Order: automatic',
  'নতুন যোগ দিয়েছেন আগে': 'Newest first',
  'শেষ খুলেছেন আগে': 'Last opened first',
  'মেয়াদ আগে শেষ আগে': 'Ending first',
  'দোকানের নাম': 'Shop name',
  'জন': 'people',
  'পেমেন্ট অনুমোদনের অপেক্ষায়': 'payments waiting for approval',
  'রিপোর্ট খোলা আছে': 'open reports',
  'জনের মেয়াদ ৭ দিনে শেষ': 'end within 7 days',
  'জন ৭ দিন অ্যাপ খোলেনি': 'have not opened the app for 7 days',
  'জনের হিসাব শুধু ফোনে, অনলাইনে নেই': 'have a khata only on the phone, not online',
  'এখন যা দেখা দরকার': 'Needs a look now',
  'সব দেখা হয়েছে': 'All done',
  'আজ অ্যাপ খুলেছেন ›': 'Opened the app today ›',
  '৭ দিনে চালু': 'Active in 7 days',
  'মোটের': 'of all:',
  'এই সপ্তাহে': 'this week',
  'অ্যাডমিন মেনু': 'Admin menu',
  // reports, help, confirmations (2026-11-25)
  'রিপোর্ট': 'Reports',
  'গেস্ট': 'Guest',
  'অফলাইনে লেখা': 'written offline',
  'ফেরত নেওয়া': 'Revoked',
  'খোলা': 'Open',
  'সমাধান হয়েছে': 'Resolved',
  'আবার খুলুন': 'Reopen',
  'মোট': 'Total',
  'কোনো রিপোর্ট নেই।': 'No reports.',
  'গেস্ট (লগইন ছাড়া)': 'Guest (not signed in)',
  'লেখা, আইডি, ইমেইল বা দোকান': 'Text, ID, email or shop',
  'রিপোর্ট খুঁজুন': 'Search reports',
  'কোন রিপোর্ট': 'Which reports',
  'ফেরত নিন': 'Revoke',
  'সাবস্ক্রিপশন দেবেন?': 'Give this subscription?',
  'হ্যাঁ, অনুমোদন দিন': 'Yes, approve',
  'হ্যাঁ, নিশ্চিত': 'Yes, confirm',
  'না': 'No',
  'মেয়াদের তারিখ বদলাবেন?': 'Change the end date?',
  'মেয়াদ এখনই শেষ করবেন?': 'End the subscription now?',
  'হেল্পলাইন ও সমস্যা রিপোর্ট': 'Helpline & problem reports',
  'হেল্পলাইন ইমেইল': 'Helpline email',
  'খালি রাখলে ইমেইল বাটন দেখাবে না।': 'Leave empty to hide the email button.',
  'অ্যাপের সেটিংস → হেল্পলাইনে দেখাবে। খালি রাখলে বাটন দেখাবে না।': 'Shown in the app under Settings → Helpline. Leave empty to hide it.',
  'অ্যাপে “সমস্যা জানান” বাটন চালু': 'Show the “Report a problem” button in the app',
  'ডান পাশে ছোট বাটন; রিপোর্ট আসবে বাম মেনুর ‘রিপোর্ট’-এ আর টেলিগ্রামে।': 'A small button on the right edge; reports arrive under Reports and on Telegram.',
  // shell / menu
  'ড্যাশবোর্ড': 'Dashboard',
  'সাবস্ক্রিপশন রিকোয়েস্ট': 'Subscription requests',
  'সাবস্ক্রিপশন অর্ডার': 'Subscription orders',
  'ইউজার': 'Users',
  'সেটিংস': 'Settings',
  'লগআউট': 'Log out',
  'সুপার অ্যাডমিন': 'Super admin',
  'অ্যাডমিন': 'Admin',
  'জমারখাতা': 'Jomarkhata',
  'মেনু': 'Menu',
  'মেনু বন্ধ': 'Close menu',
  'লোড হচ্ছে…': 'Loading…',
  'লোড করা যায়নি।': 'Could not load.',
  'করা যায়নি।': 'Could not do that.',
  'এই অ্যাকাউন্টের অ্যাডমিন অনুমতি নেই।': 'This account has no admin access.',
  'সার্ভারে যোগাযোগ করা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।': 'Could not reach the server. Check the internet and try again.',
  // dashboard
  'মোট ইউজার': 'Total users',
  'ট্রায়ালে': 'On trial',
  'পেইড': 'Paid',
  'মেয়াদ শেষ': 'Expired',
  'গ্রেস চলছে': 'In grace',
  'গ্রেস': 'Grace',
  'লেখা বন্ধ': 'Read-only',
  'মেয়াদ শেষ, কিন্তু আরও': 'expired, but can still write for',
  'দিন লিখতে পারবেন, তারপর লেখা বন্ধ': 'more days, then read-only',
  'লেখা বন্ধ (শুধু দেখা ও ব্যাকআপ)': 'read-only (view and backup only)',
  'নতুন পেমেন্ট রিকোয়েস্ট': 'New payment requests',
  '৭ দিনের মধ্যে মেয়াদ শেষ হবে': 'Ending within 7 days',
  'সামনের ৭ দিনে কারো মেয়াদ শেষ হচ্ছে না।': 'No subscription ends in the next 7 days.',
  'নতুন ইউজার (গত ৩০ দিন)': 'New users (last 30 days)',
  'আয় (গত ৬ মাস)': 'Revenue (last 6 months)',
  'সাবস্ক্রিপশনের অবস্থা': 'Subscription status',
  'ট্রায়াল': 'Trial',
  'নতুন ইউজার': 'New users',
  'আয় (টাকা)': 'Revenue (BDT)',
  // users table
  'কাউকে পাওয়া যায়নি।': 'Nobody found.',
  'আইডি': 'ID',
  'দোকান / নাম': 'Shop / name',
  'ইমেইল · ফোন': 'Email · phone',
  'অবস্থা': 'Status',
  'মেয়াদ': 'Valid until',
  'যোগ দিয়েছেন': 'Joined',
  '(বন্ধ)': '(blocked)',
  '(অ্যাডমিন)': '(admin)',
  'দিন বাকি': 'days left',
  'আইডি, ইমেইল, ফোন, দোকান বা রেফারেল কোড': 'ID, email, phone, shop or referral code',
  'ইউজার খুঁজুন': 'Search users',
  'খুঁজুন': 'Search',
  'কাদের দেখাবে': 'Show',
  'সবাই': 'All',
  'বন্ধ': 'Blocked',
  'আগের': 'Previous',
  'পরের': 'Next',
  // payments
  'TrxID, আইডি, ইমেইল, দোকান বা নম্বর': 'TrxID, ID, email, shop or number',
  'পেমেন্ট খুঁজুন': 'Search payments',
  'কোন রিকোয়েস্ট': 'Which requests',
  'অপেক্ষায়': 'Pending',
  'অনুমোদিত': 'Approved',
  'বাতিল': 'Rejected',
  'সব': 'All',
  'নতুন কোনো রিকোয়েস্ট নেই।': 'No new requests.',
  'কিছু নেই।': 'Nothing here.',
  'তারিখ': 'Date',
  'দোকান / আইডি': 'Shop / ID',
  'প্ল্যান': 'Plan',
  'টাকা': 'Amount',
  'মাধ্যম · নম্বর': 'Method · number',
  'কারণ': 'Reason',
  'অনুমোদন': 'Approve',
  'বাতিল করুন': 'Reject',
  'পর্যন্ত': 'until',
  'দিন': 'days',
  'বিকাশ': 'bKash',
  'নগদ': 'Nagad',
  'ব্যাংক': 'Bank',
  'ক্যাশ': 'Cash',
  'ফ্রি': 'Free',
  // user detail
  '← সব ইউজার': '← All users',
  'ইমেইল': 'Email',
  'ফোন': 'Phone',
  'চালু': 'Active',
  'রেফারেল কোড': 'Referral code',
  'যাকে দিয়ে এসেছে': 'Referred by',
  'শেষ দেখা': 'Last seen',
  'চালু করুন': 'Unblock',
  'বন্ধ করুন': 'Block',
  'সাবস্ক্রিপশন': 'Subscription',
  'টাকা (ঐচ্ছিক)': 'Amount (optional)',
  'TrxID (ঐচ্ছিক)': 'TrxID (optional)',
  'নোট (ঐচ্ছিক)': 'Note (optional)',
  'মাধ্যম': 'Method',
  'দিন বাড়ান': 'Add days',
  'শেষ তারিখ': 'End date',
  'এই তারিখ পর্যন্ত': 'Until this date',
  'এখনই মেয়াদ শেষ': 'Expire now',
  'দিন বাড়ালে বাকি থাকা দিনের পরে যোগ হয়। প্রতিটা বদল নিচের ইতিহাসে থাকে।': 'Added days go after the remaining days. Every change is kept in the history below.',
  'টাকা, TrxID আর নোট ঐচ্ছিক — শুধু রেকর্ড রাখার জন্য (যেমন কেউ সরাসরি টাকা দিল, বা প্রচারের জন্য ফ্রি দিন)।':
    'Amount, TrxID and note are optional — only for the record (e.g. paid you directly, or free days for promotion).',
  'সাবস্ক্রিপশনের ইতিহাস': 'Subscription history',
  'এখনও কোনো বদল নেই।': 'No changes yet.',
  'কাজ': 'Action',
  'আগে → পরে': 'Before → after',
  'টাকা · মাধ্যম': 'Amount · method',
  'TrxID · নোট': 'TrxID · note',
  'কে করেছে': 'By',
  'এই ইউজারের রেফারেলে এসেছে': 'Joined with this user’s code',
  'এখনও কেউ না।': 'Nobody yet.',
  'মেয়াদ বাড়ানো': 'Extended',
  'তারিখ ঠিক করা': 'Date set',
  'মেয়াদ শেষ করা': 'Expired',
  'মালিক': 'Owner',
  'রেফারেলের ধরন': 'Referral type',
  'সাধারণ (ফ্রি মাস)': 'Regular (free months)',
  'প্রচারক (কমিশন)': 'Promoter (commission)',
  'কল': 'Call',
  // settings
  'সংরক্ষণ হয়েছে। অ্যাপে কয়েক মিনিটের মধ্যে বদলাবে।': 'Saved. The app updates within a few minutes.',
  'সংরক্ষণ করা যায়নি।': 'Could not save.',
  'প্ল্যান ও দাম': 'Plans & prices',
  'প্ল্যানের নাম': 'Plan name',
  'যেমন: ৬ মাস': 'e.g. 6 months',
  'দাম (টাকা)': 'Price (BDT)',
  'মুছুন': 'Delete',
  'মুছে ফেলবেন?': 'Delete this?',
  'ভিডিও': 'Video',
  'এই লিংক আরেকটা ভিডিওতেও আছে — একই ভিডিও দুইবার দেখাবে।': 'This link is also on another video — the same video will show twice.',
  'হ্যাঁ, মুছুন': 'Yes, delete',
  'QR ছবিটা এখনই মুছে যাবে।': 'The QR image will be deleted right away.',
  'তালিকা থেকে সরে যাবে। নিচের সেভ বাটন চাপলে তবেই সার্ভারে বদলাবে।': 'It will be removed from the list. The server changes only when you press Save below.',
  'নাম ছাড়া প্ল্যান': 'Unnamed plan',
  'নাম ছাড়া ভিডিও': 'Unnamed video',
  'নাম · দিন · দাম (টাকা)। অ্যাপের ‘নবায়ন’ পাতায় এগুলোই দেখাবে।': 'Name · days · price (BDT). Shown on the app’s renew screen.',
  'প্ল্যান যোগ করুন': 'Add plan',
  'পেমেন্টের নম্বর ও সাহায্য': 'Payment numbers & help',
  'বিকাশ নম্বর': 'bKash number',
  'নগদ নম্বর': 'Nagad number',
  'ব্যাংক অ্যাকাউন্ট': 'Bank account',
  'WhatsApp হেল্পলাইন': 'WhatsApp helpline',
  'অ্যাপের ‘সাহায্য দরকার?’ বাটনে যাবে।': 'Used by the app’s “Need help?” button.',
  'ট্রায়াল ও রেফারেল': 'Trial & referral',
  'ফ্রি ট্রায়াল (দিন)': 'Free trial (days)',
  'শুধু নতুন অ্যাকাউন্টে খাটবে।': 'Applies to new accounts only.',
  'রেফারেল কমিশন (%)': 'Referral commission (%)',
  'বদলালে শুধু পরের পেমেন্টে খাটবে।': 'A change applies to later payments only.',
  'টেলিগ্রাম অ্যালার্ট': 'Telegram alerts',
  'বট চালু আছে (token সার্ভারের .env-এ)।': 'Bot is on (token in the server .env).',
  'বট token সেট করা নেই (সার্ভারের .env-এ TELEGRAM_BOT_TOKEN দিন)।': 'Bot token not set (add TELEGRAM_BOT_TOKEN to the server .env).',
  'কাকে মেসেজ যাবে (chat ID, কমা দিয়ে একাধিক)': 'Who receives alerts (chat IDs, comma-separated)',
  '@userinfobot থেকে নিজের ID নিন। বটকে একবার /start পাঠাতে হবে।': 'Get your ID from @userinfobot. Send /start to the bot once.',
  'সংরক্ষণ হচ্ছে…': 'Saving…',
  'সংরক্ষণ করুন': 'Save',
  // login
  'অ্যাডমিন প্যানেল': 'Admin panel',
  'জমারখাতা · শুধু অনুমোদিত অ্যাকাউন্ট': 'Jomarkhata · authorised accounts only',
  'লগইন সেট করা নেই (Firebase / API env)।': 'Login is not configured (Firebase / API env).',
  'পাসওয়ার্ড': 'Password',
  'যাচাই হচ্ছে…': 'Checking…',
  'লগইন': 'Log in',
  'অথবা': 'or',
  'Google দিয়ে লগইন': 'Continue with Google',
  'লগইন করা যায়নি।': 'Could not log in.',
  // activity (2026-12-02)
  'শেষ ব্যবহার': 'Last used',
  'অ্যাপ খুলেছে': 'Opened app',
  'শেষ এন্ট্রি': 'Last entry',
  'অনলাইনে রেখেছে': 'Saved online',
  // earlier copies (2026-12-04)
  'আগের হিসাব': 'Earlier copies',
  'এখনও কোনো আগের হিসাব নেই।': 'No earlier copies yet.',
  'কোনটা': 'Kind',
  'ফেরত দিন': 'Bring back',
  'দিনের হিসাব': 'End of a day',
  'খাতা নতুন করে শুরুর আগে': 'Before a reset',
  'ফেরত আনার আগে': 'Before a bring-back',
  'এই হিসাব ফেরত দেবেন?': 'Bring this copy back?',
  'ইউজারের সব ডিভাইসে এই হিসাব চলে যাবে। এখনকার খাতাটাও এই তালিকায় থেকে যাবে, তাই পরে উল্টানো যাবে।': "It becomes the user's khata on every device. The current khata stays in this list, so it can be undone.",
  'ফেরত দেওয়া হয়েছে। ইউজারের অ্যাপ পরের বার খুললেই এই হিসাব পাবে।': 'Brought back. The user gets it the next time the app opens.',
  // devices (2026-12-03)
  'ডিভাইস': 'Devices',
  'অ্যাপ': 'App',
  'ব্রাউজার': 'Browser',
  'এখনো জানা নেই': 'Not known yet',
  'মোট এন্ট্রি': 'Entries',
  'অনলাইনে কপি নেই': 'No online copy',
  '৭ দিন অ্যাপ খোলেনি': 'Not opened for 7 days',
  'এন্ট্রি': 'entries',
};

function read(): AdminLang {
  try {
    return localStorage.getItem(KEY) === 'en' ? 'en' : 'bn';
  } catch {
    return 'bn';
  }
}

export function setAdminLang(lang: AdminLang) {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useAdminLang(): AdminLang {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener(EVENT, cb);
      return () => window.removeEventListener(EVENT, cb);
    },
    read,
    () => 'bn',
  );
}

/** tr('বাংলা লেখা') → English in English mode, else unchanged. */
export function useTr() {
  const lang = useAdminLang();
  return useCallback((bn: string) => (lang === 'en' ? (EN[bn] ?? bn) : bn), [lang]);
}

/** Dates for the admin: dd/MM/yyyy (Bangla digits in বাংলা mode). */
export function useFmtDate() {
  const lang = useAdminLang();
  return useCallback(
    (d: string | Date | null | undefined) => {
      if (!d) return '—';
      const x = new Date(d);
      if (Number.isNaN(x.getTime())) return '—';
      const p = (n: number) => String(n).padStart(2, '0');
      const s = `${p(x.getDate())}/${p(x.getMonth() + 1)}/${x.getFullYear()}`;
      return lang === 'en' ? s : s.replace(/\d/g, (c) => '০১২৩৪৫৬৭৮৯'[Number(c)]);
    },
    [lang],
  );
}

/** "কতক্ষণ আগে" (owner, 2026-12-02): এইমাত্র / ৫ মিনিট আগে / ২ ঘণ্টা আগে / ৩ দিন আগে; older → dd/MM/yyyy. */
export function useAgo() {
  const lang = useAdminLang();
  const fd = useFmtDate();
  return useCallback(
    (d: string | Date | null | undefined, now: number = Date.now()) => {
      if (!d) return '—';
      const t = new Date(d).getTime();
      if (Number.isNaN(t)) return '—';
      const min = Math.max(0, Math.floor((now - t) / 60_000));
      const bn = (n: number) => (lang === 'en' ? String(n) : String(n).replace(/\d/g, (c) => '০১২৩৪৫৬৭৮৯'[Number(c)]));
      if (min < 2) return lang === 'en' ? 'just now' : 'এইমাত্র';
      if (min < 60) return lang === 'en' ? `${min} min ago` : `${bn(min)} মিনিট আগে`;
      const h = Math.floor(min / 60);
      if (h < 24) return lang === 'en' ? `${h} h ago` : `${bn(h)} ঘণ্টা আগে`;
      const days = Math.floor(h / 24);
      if (days <= 30) return lang === 'en' ? `${days} d ago` : `${bn(days)} দিন আগে`;
      return fd(d);
    },
    [lang, fd],
  );
}

/** Numbers: Bangla digits in বাংলা mode. */
export function useNum() {
  const lang = useAdminLang();
  return useCallback((n: number) => (lang === 'en' ? n.toLocaleString('en-IN') : n.toLocaleString('en-IN').replace(/\d/g, (c) => '০১২৩৪৫৬৭৮৯'[Number(c)])), [lang]);
}
