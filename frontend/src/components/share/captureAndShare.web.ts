/**
 * Web-only implementation of the concept-card share flow.
 * Uses html-to-image to rasterize a DOM element to PNG, then either the
 * Web Share API (Chrome Android / Safari iOS) with file support, or a
 * plain <a download> fallback for desktop browsers.
 *
 * Metro auto-picks this file over `captureAndShare.ts` when
 * Platform.OS === 'web'.
 */

export type CaptureArgs = {
  viewRef: any;
  webNode?: HTMLElement | null;
  fileName: string;
  shareTitle: string;
  shareText: string;
};

export async function captureAndShareConceptCard({
  webNode,
  fileName,
  shareTitle,
  shareText,
}: CaptureArgs): Promise<{ ok: boolean; reason?: string }> {
  const node =
    webNode ||
    (typeof document !== 'undefined'
      ? (document.querySelector('[data-testid="share-card-canvas"]') as HTMLElement | null)
      : null);

  if (!node) return { ok: false, reason: 'no-web-node' };

  const { toPng } = require('html-to-image');
  const dataUrl: string = await toPng(node, {
    width: 1080,
    height: 1080,
    pixelRatio: 1,
    cacheBust: true,
    backgroundColor: '#FAF8F3',
  });

  const blob: Blob = await (await fetch(dataUrl)).blob();
  const file = new File([blob], `${fileName}.png`, { type: 'image/png' });

  const nav: any = typeof navigator !== 'undefined' ? navigator : null;
  if (nav?.canShare && nav.canShare({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: shareTitle, text: shareText });
      return { ok: true };
    } catch (e: any) {
      if (e?.name === 'AbortError') return { ok: true };
    }
  }

  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `${fileName}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return { ok: true, reason: 'downloaded' };
}
