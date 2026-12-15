export function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return !!nav.standalone || !!globalThis.matchMedia?.('(display-mode: standalone)').matches;
}

/** iPhone, iPod or iPad, also when iPadOS asks for desktop sites and says it is a Mac. */
export function isIos(ua = navigator.userAgent, touchPoints = navigator.maxTouchPoints): boolean {
  return /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
}

/**
 * Safari's engine, WebKit, which may wipe the data of a site the user hasn't opened for 7 days
 * of browser use. That is Safari on the Mac and every browser on iPhone and iPad: Chrome,
 * Firefox and the rest must use WebKit there too. Other browsers on the Mac also say
 * "Safari" in their user agent, so those are ruled out by name.
 */
export function isWebKit(ua = navigator.userAgent, touchPoints = navigator.maxTouchPoints): boolean {
  if (isIos(ua, touchPoints)) return true;
  return /Safari\//.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox|Android/.test(ua);
}

export function isAndroid(): boolean {
  return /android/i.test(navigator.userAgent);
}
