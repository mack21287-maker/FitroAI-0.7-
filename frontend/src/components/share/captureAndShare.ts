import { Platform } from 'react-native';

/**
 * Native (iOS / Android) implementation of the concept-card share flow.
 * Captures a rendered View as a 1080x1080 PNG using react-native-view-shot,
 * then opens the OS share sheet via expo-sharing.
 *
 * A parallel `.web.ts` file provides the browser implementation
 * (html-to-image + navigator.share / download fallback). Metro auto-selects
 * the correct file per platform.
 */

export type CaptureArgs = {
  viewRef: any;
  webNode?: HTMLElement | null;
  fileName: string;
  shareTitle: string;
  shareText: string;
};

export async function captureAndShareConceptCard({
  viewRef,
  fileName,
  shareTitle,
}: CaptureArgs): Promise<{ ok: boolean; reason?: string }> {
  if (Platform.OS === 'web') {
    // Metro should never take this branch (see captureAndShare.web.ts), but
    // guard just in case a native artifact ends up running in a web context.
    return { ok: false, reason: 'wrong-platform' };
  }

  try {
    // Static requires only — metro must be able to resolve these on native.
    const { captureRef } = require('react-native-view-shot');
    const Sharing = require('expo-sharing');
    const FileSystem = require('expo-file-system');

    const tmpUri: string = await captureRef(viewRef, {
      format: 'png',
      quality: 1,
      result: 'tmpfile',
      width: 1080,
      height: 1080,
    });

    const target = `${FileSystem.cacheDirectory}${fileName}.png`;
    try {
      await FileSystem.moveAsync({ from: tmpUri, to: target });
    } catch {
      /* fall through with tmpUri if move fails */
    }
    const info = await FileSystem.getInfoAsync(target);
    const uri = info.exists ? target : tmpUri;

    if (!(await Sharing.isAvailableAsync())) {
      return { ok: false, reason: 'sharing-unavailable' };
    }
    await Sharing.shareAsync(uri, {
      dialogTitle: shareTitle,
      mimeType: 'image/png',
      UTI: 'public.png',
    });
    return { ok: true };
  } catch (e: any) {
    return { ok: false, reason: e?.message || 'capture-failed' };
  }
}
