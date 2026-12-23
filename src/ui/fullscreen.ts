import { useEffect, useState } from 'react';

// Full screen hides the browser's tabs and address bar, which is what you want on a TV.
// Older Safari only has the webkit-prefixed version of the API.

type FsDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
};
type FsElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

const doc = () => document as FsDocument;

export function fullscreenSupported(): boolean {
  return !!(document.fullscreenEnabled || doc().webkitFullscreenEnabled);
}

export function isFullscreen(): boolean {
  return !!(document.fullscreenElement || doc().webkitFullscreenElement);
}

/** Must be called from a click or key press. Resolves to whether the browser went full screen. */
export function enterFullscreen(): Promise<boolean> {
  if (isFullscreen()) return Promise.resolve(true);
  const el = document.documentElement as FsElement;
  try {
    const result = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen?.();
    const answered = Promise.resolve(result).then(
      () => isFullscreen(),
      () => false,
    );
    // Some embedded browsers never answer the request; don't wait on them forever.
    const gaveUp = new Promise<boolean>((resolve) => window.setTimeout(() => resolve(isFullscreen()), 1500));
    return Promise.race([answered, gaveUp]);
  } catch {
    return Promise.resolve(false);
  }
}

export function exitFullscreen(): void {
  if (!isFullscreen()) return;
  try {
    const result = document.exitFullscreen ? document.exitFullscreen() : doc().webkitExitFullscreen?.();
    Promise.resolve(result).catch(() => {});
  } catch {
    // already out of full screen
  }
}

/** Toggles full screen. Resolves to whether it ended up full screen. */
export function toggleFullscreen(): Promise<boolean> {
  if (isFullscreen()) {
    exitFullscreen();
    return Promise.resolve(false);
  }
  return enterFullscreen();
}

export function useFullscreen(): boolean {
  const [full, setFull] = useState(isFullscreen);
  useEffect(() => {
    const update = () => setFull(isFullscreen());
    document.addEventListener('fullscreenchange', update);
    document.addEventListener('webkitfullscreenchange', update);
    return () => {
      document.removeEventListener('fullscreenchange', update);
      document.removeEventListener('webkitfullscreenchange', update);
    };
  }, []);
  return full;
}

/** Hides the mouse pointer after it sits still for a while (only while `active`). */
export function useIdleCursor(active: boolean, ms = 2500): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!active) {
      setIdle(false);
      return;
    }
    let timer = window.setTimeout(() => setIdle(true), ms);
    const wake = () => {
      setIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), ms);
    };
    window.addEventListener('mousemove', wake);
    window.addEventListener('mousedown', wake);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('mousemove', wake);
      window.removeEventListener('mousedown', wake);
    };
  }, [active, ms]);
  return idle;
}
