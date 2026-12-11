import {
  checkVerifier,
  deriveKey,
  deriveKeyBits,
  importKey,
  isSealed,
  makeVerifier,
  newKeyParams,
  open,
  seal,
  xorBytes,
} from './crypto';

describe('crypto', () => {
  // Few iterations keep the tests fast; production uses DEFAULT_ITERATIONS.
  const params = newKeyParams(1000);

  it('round-trips a value through seal and open', async () => {
    const key = await deriveKey('1234', params);
    const sealed = await seal(key, { a: 1, text: 'gedachte' });
    expect(isSealed(sealed)).toBe(true);
    expect(JSON.stringify(sealed)).not.toContain('gedachte');
    expect(await open(key, sealed)).toEqual({ a: 1, text: 'gedachte' });
  });

  it('rejects the wrong key', async () => {
    const right = await deriveKey('1234', params);
    const wrong = await deriveKey('4321', params);
    const sealed = await seal(right, 'x');
    await expect(open(wrong, sealed)).rejects.toBeTruthy();
    const verifier = await makeVerifier(right);
    expect(await checkVerifier(right, verifier)).toBe(true);
    expect(await checkVerifier(wrong, verifier)).toBe(false);
  });

  it('uses a fresh IV for every seal', async () => {
    const key = await deriveKey('1234', params);
    const a = await seal(key, 'same');
    const b = await seal(key, 'same');
    expect(a).not.toEqual(b);
  });

  it('gives the same key from raw bits, also after splitting and joining them', async () => {
    const sealed = await seal(await deriveKey('1234', params), 'gedachte');
    const bits = await deriveKeyBits('1234', params);
    const pad = crypto.getRandomValues(new Uint8Array(bits.length));
    const joined = xorBytes(xorBytes(bits, pad), pad);
    expect(await open(await importKey(joined), sealed)).toBe('gedachte');
  });
});
