/**
 * Local encryption with the Web Crypto API: a key is derived from the user's pincode or
 * password (PBKDF2-SHA256) and used for AES-GCM. Nothing here ever leaves the device, and
 * there is deliberately no recovery: a forgotten pincode means the data cannot be decrypted.
 */
export interface Sealed {
  iv: string;
  ct: string;
}

export interface KeyParams {
  salt: string;
  iterations: number;
}

export const DEFAULT_ITERATIONS = 600_000;
const VERIFIER_TEXT = 'cogito-verifier-v1';

const enc = new TextEncoder();
const dec = new TextDecoder();

export function toB64(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

export function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export function newKeyParams(iterations = DEFAULT_ITERATIONS): KeyParams {
  return { salt: toB64(crypto.getRandomValues(new Uint8Array(16))), iterations };
}

export async function deriveKey(secret: string, params: KeyParams): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: fromB64(params.salt), iterations: params.iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function seal(key: CryptoKey, value: unknown): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    enc.encode(JSON.stringify(value)),
  );
  return { iv: toB64(iv), ct: toB64(new Uint8Array(ct)) };
}

export async function open<T>(key: CryptoKey, sealed: Sealed): Promise<T> {
  const pt = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromB64(sealed.iv) },
    key,
    fromB64(sealed.ct),
  );
  return JSON.parse(dec.decode(pt)) as T;
}

export function makeVerifier(key: CryptoKey): Promise<Sealed> {
  return seal(key, VERIFIER_TEXT);
}

/** True when the key decrypts the verifier, i.e. the pincode was right. */
export async function checkVerifier(key: CryptoKey, verifier: Sealed): Promise<boolean> {
  try {
    return (await open<string>(key, verifier)) === VERIFIER_TEXT;
  } catch {
    return false;
  }
}

export function isSealed(v: unknown): v is Sealed {
  return typeof v === 'object' && v !== null && 'iv' in v && 'ct' in v;
}
