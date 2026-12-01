/**
 * Where a tutorial video's "▶ ভিডিও" button shows (owner, 01/12/2026; docs/plans/VIDEO_HELP_PLAN.md
 * at the workspace root). Same keys as the backend's VIDEO_PLACES. One video per page; the admin
 * picks the page, and the list groups itself from it (no separate "group" to choose).
 */
import type { AppRoute } from '@/types/domain';

export const VIDEO_PLACES = ['list', 'start', 'sale', 'purchase', 'cash', 'dues', 'party', 'reports', 'stock', 'settings'] as const;
export type VideoPlace = (typeof VIDEO_PLACES)[number];

/** Admin dropdown labels. */
export const PLACE_LABEL: Record<VideoPlace, string> = {
  list: 'শুধু তালিকায়',
  start: 'শুরু করুন (প্রথমে এটা দেখুন)',
  sale: 'বিক্রির পাতা',
  purchase: 'কেনার পাতা',
  cash: 'ক্যাশ ও খরচের পাতা',
  dues: 'বাকির পাতা',
  party: 'একজন কাস্টমারের পাতা',
  reports: 'রিপোর্টের পাতা',
  stock: 'স্টকের পাতা',
  settings: 'সেটিংস (ব্যাকআপ, নবায়ন)',
};

export type VideoGroup = 'start' | 'daily' | 'dues' | 'books' | 'more';
export const GROUP_TITLE: Record<VideoGroup, string> = {
  start: 'শুরু করুন',
  daily: 'প্রতিদিনের কাজ',
  dues: 'বাকি',
  books: 'হিসাব দেখা',
  more: 'আরও ভিডিও',
};
export const GROUP_ORDER: VideoGroup[] = ['start', 'daily', 'dues', 'books', 'more'];

export function groupOf(place: string | undefined): VideoGroup {
  switch (place) {
    case 'start':
      return 'start';
    case 'sale':
    case 'purchase':
    case 'cash':
      return 'daily';
    case 'dues':
    case 'party':
      return 'dues';
    case 'reports':
    case 'stock':
    case 'settings':
      return 'books';
    default:
      return 'more';
  }
}

/** The page the shopkeeper is on → its video place (home and "সব লেনদেন" have none). */
export function placeForRoute(route: AppRoute, partyOpen: boolean): VideoPlace | null {
  switch (route) {
    case 'sales':
      return 'sale';
    case 'purchases':
      return 'purchase';
    case 'cash':
      return 'cash';
    case 'dues':
      return partyOpen ? 'party' : 'dues';
    case 'reports':
      return 'reports';
    case 'stock':
      return 'stock';
    case 'settings':
      return 'settings';
    default:
      return null;
  }
}
