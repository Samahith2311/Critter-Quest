export type Quality = 'high' | 'low';
const KEY = 'samahith-quality';

export function getQuality(): Quality {
  try {
    return localStorage.getItem(KEY) === 'low' ? 'low' : 'high';
  } catch {
    return 'high';
  }
}

/** Saves the choice and tells the renderer. Low turns shadows off for slower graphics cards. */
export function setQuality(quality: Quality): void {
  try {
    localStorage.setItem(KEY, quality);
  } catch {
    /* storage blocked: the choice lasts until the page closes */
  }
  window.dispatchEvent(new CustomEvent('quality', { detail: quality }));
}

/** The browser's pixel ratio, never above 2: a sharper picture past that costs a lot and shows little. */
export const pixelRatio = (): number => Math.min(window.devicePixelRatio || 1, 2);
