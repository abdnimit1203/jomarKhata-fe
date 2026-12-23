/** Small "শর্ত · প্রাইভেসি" links. New tab, so a half-typed form or the open khata stays as it is. */
const LINK = 'underline underline-offset-2 hover:text-ink';

const Terms = ({ children }: { children: string }) => (
  <a href="/terms" target="_blank" rel="noopener" className={LINK}>
    {children}
  </a>
);
const Privacy = ({ children }: { children: string }) => (
  <a href="/privacy" target="_blank" rel="noopener" className={LINK}>
    {children}
  </a>
);

export function LegalLinks({ className = '' }: { className?: string }) {
  return (
    <p className={`text-xs text-ink-subtle ${className}`}>
      <Privacy>প্রাইভেসি নীতি</Privacy> · <Terms>শর্ত</Terms>
    </p>
  );
}

/** One line under the sign-in card. */
export function LegalConsent() {
  return (
    <p className="mt-3 text-xs text-ink-subtle">
      এগিয়ে গেলে আমাদের <Terms>শর্ত</Terms> ও <Privacy>প্রাইভেসি নীতি</Privacy> মেনে নিচ্ছেন।
    </p>
  );
}
