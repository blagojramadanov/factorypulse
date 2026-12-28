import { createHash, timingSafeEqual } from 'node:crypto';

// Returns a function that checks if a value is the correct API key.
//
// A normal comparison (===) can stop at the first difference, so its
// duration could reveal parts of the key. timingSafeEqual prevents this.
// It needs values of equal length, so we compare hashes of the keys.
export function createApiKeyCheck(expectedKey: string): (value: unknown) => boolean {
  const expectedHash = hash(expectedKey);
  return (value) => typeof value === 'string' && timingSafeEqual(hash(value), expectedHash);
}

function hash(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}
