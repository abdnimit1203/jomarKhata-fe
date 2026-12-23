'use client';

import { useServerConfig } from '@/lib/serverConfig';
import { supportEmailLink, supportLink } from '@/lib/support';

/** Helpline from the admin settings, so the address is never written twice. */
export function LegalContact() {
  const { supportWhatsApp, supportEmail } = useServerConfig();
  const wa = supportWhatsApp ? supportLink() : null;
  const mail = supportEmail ? supportEmailLink() : null;
  const link = 'font-semibold text-primary-ink underline underline-offset-2';
  if (!wa && !mail) return <>অ্যাপের সেটিংস থেকে আমাদের লিখুন।</>;
  return (
    <>
      {wa && (
        <a href={wa} target="_blank" rel="noopener noreferrer" className={link}>
          WhatsApp
        </a>
      )}
      {wa && mail && ' অথবা '}
      {mail && (
        <a href={mail} className={`${link} break-all`}>
          {supportEmail}
        </a>
      )}
      {'-এ লিখুন।'}
    </>
  );
}
