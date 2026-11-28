import { redirect } from 'next/navigation';

/** "সাবস্ক্রিপশন অর্ডার" is now the অনুমোদিত tab of পেমেন্ট (old links and bookmarks keep working). */
export default function Page() {
  redirect('/admin/payments?status=approved');
}
