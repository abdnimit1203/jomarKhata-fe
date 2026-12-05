'use client';

/**
 * Give a file to the phone's share sheet (WhatsApp, Drive, Gmail …), or download it where there is
 * none (most PCs) or sharing files is refused. EFFICIENT_SYNC_PLAN step 4.
 */
import { downloadTextFile } from './format';

export type ShareResult = 'shared' | 'downloaded' | 'cancelled';

type ShareNav = {
  canShare?: (data: { files: File[] }) => boolean;
  share?: (data: { files: File[]; title?: string }) => Promise<void>;
};

export async function shareOrDownload(
  name: string,
  text: string,
  mime: string,
  deps: { nav?: ShareNav; download?: (name: string, text: string, mime: string) => void } = {},
): Promise<ShareResult> {
  const nav = deps.nav ?? (typeof navigator !== 'undefined' ? (navigator as unknown as ShareNav) : {});
  const download = deps.download ?? downloadTextFile;
  const file = new File([text], name, { type: mime });
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: name });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return 'cancelled'; // the owner closed the sheet
      // sharing refused (e.g. not allowed here): fall back to a download
    }
  }
  download(name, text, mime);
  return 'downloaded';
}
