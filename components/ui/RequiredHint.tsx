/**
 * Required fields, made obvious (demo feedback: young shopkeepers didn't know what they must fill).
 * ReqStar = the red * after a required label; RequiredHint = one line at the top of a form.
 */
import React from 'react';

export function ReqStar() {
  return (
    <span className="ml-0.5 font-extrabold text-danger" aria-label="আবশ্যক">
      *
    </span>
  );
}

export function RequiredHint() {
  return (
    <p className="rounded-xl bg-danger-soft px-3 py-2 text-xs font-semibold text-danger">
      লাল <span className="font-extrabold">*</span> দেওয়া ঘরগুলো দিলেই হবে — বাকি সব ঐচ্ছিক।
    </p>
  );
}

/** "নাম *" (a plain string label) -> "নাম" + red star. */
export function LabelWithStar({ text }: { text: string }) {
  const req = /\s\*$/.test(text);
  return (
    <>
      {req ? text.replace(/\s\*$/, '') : text}
      {req && <ReqStar />}
    </>
  );
}
