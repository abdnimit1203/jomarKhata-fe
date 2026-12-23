'use client';

import React, { useEffect, useRef, useState } from 'react';

/** A little longer than the exit animations in globals.css (.jk-*-out), so they always finish. */
const EXIT_MS = 180;

const FOCUSABLE = ['button:not([disabled])', 'a[href]', 'input:not([disabled])', 'textarea:not([disabled])', '[tabindex="0"]']
  .map((s) => `${s}:not([tabindex="-1"])`)
  .join(', ');

/** Tab goes round inside the sheet instead of into the page behind it. */
function keepTabInside(e: React.KeyboardEvent<HTMLDivElement>) {
  const box = e.currentTarget;
  // A dropdown opened from the sheet lives outside it in the DOM and handles its own keys.
  if (e.key !== 'Tab' || !box.contains(e.target as Node)) return;
  const items = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
  if (items.length === 0) return;
  const first = items[0];
  const last = items[items.length - 1];
  const at = document.activeElement;
  if (e.shiftKey && (at === first || at === box)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && at === last) {
    e.preventDefault();
    first.focus();
  }
}

/**
 * Keeps a sheet or dialog on screen just long enough for its closing animation (plain CSS, no
 * animation library in the start-up code).
 *
 * While closing it shows the last open content, frozen, because callers often clear their data at the
 * same moment. It is also `inert`, so a second tap can't press a button in a form that is going away.
 *
 * While open it holds the keyboard focus (PC users, screen readers) and gives it back on close.
 */
export function Presence({
  open,
  children,
  className = '',
  ...wrapper
}: { open: boolean; children: React.ReactNode } & Omit<React.HTMLAttributes<HTMLDivElement>, 'children'>) {
  const box = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(children);
  // Adjusted during render (React's own pattern), so the open content is never one frame late.
  if (open && !mounted) setMounted(true);
  if (open && shown !== children) setShown(children);

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement;
    // A form that focuses its own first field keeps that focus.
    if (!(before instanceof HTMLElement) || box.current?.contains(before)) return;
    box.current?.focus({ preventScroll: true });
    return () => {
      // Never back into a text field: on a phone that would pop the keyboard up again.
      if (before.isConnected && !before.matches('input, textarea')) before.focus({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    if (open || !mounted) return;
    const t = window.setTimeout(() => {
      setMounted(false);
      setShown(null);
    }, EXIT_MS);
    return () => window.clearTimeout(t);
  }, [open, mounted]);

  if (!open && !mounted) return null;
  return (
    <div
      {...wrapper}
      ref={box}
      tabIndex={-1}
      onKeyDown={keepTabInside}
      className={`${className} outline-none`}
      data-closing={open ? undefined : ''}
      inert={!open}
    >
      {open ? children : shown}
    </div>
  );
}
