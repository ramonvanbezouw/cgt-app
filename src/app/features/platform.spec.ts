import { isIos, isWebKit } from './platform';

const UA = {
  iphoneSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
  iphoneChrome:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
  iphoneFirefox:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/133.0 Mobile/15E148 Safari/605.1.15',
  // iPadOS asks for desktop sites by default and then looks like a Mac, apart from touch.
  macSafari:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15',
  macChrome:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  macEdge:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  macFirefox: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0',
  androidChrome:
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  androidSamsung:
    'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36',
  windowsChrome:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};

describe('isWebKit', () => {
  it('is true for every browser on iPhone and for Safari on the Mac', () => {
    expect(isWebKit(UA.iphoneSafari, 5)).toBe(true);
    expect(isWebKit(UA.iphoneChrome, 5)).toBe(true);
    expect(isWebKit(UA.iphoneFirefox, 5)).toBe(true);
    expect(isWebKit(UA.macSafari, 0)).toBe(true);
  });

  it('is true for an iPad that says it is a Mac, whatever the browser', () => {
    expect(isIos(UA.macSafari, 5)).toBe(true);
    expect(isWebKit(UA.macSafari, 5)).toBe(true);
    expect(isWebKit(UA.macChrome, 5)).toBe(true);
  });

  it('is false for Chromium and Firefox browsers elsewhere', () => {
    expect(isWebKit(UA.macChrome, 0)).toBe(false);
    expect(isWebKit(UA.macEdge, 0)).toBe(false);
    expect(isWebKit(UA.macFirefox, 0)).toBe(false);
    expect(isWebKit(UA.androidChrome, 5)).toBe(false);
    expect(isWebKit(UA.androidSamsung, 5)).toBe(false);
    expect(isWebKit(UA.windowsChrome, 0)).toBe(false);
  });
});
