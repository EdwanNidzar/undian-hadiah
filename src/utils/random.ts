/**
 * Cryptographically fair random index selection using rejection sampling
 * to eliminate modulo bias.
 */
export function pickFairRandomIndex(length: number): number {
  if (length <= 0) return -1;
  if (length === 1) return 0;

  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const maxUint32 = 0xffffffff;
    const limit = maxUint32 - ((maxUint32 + 1) % length);
    const buffer = new Uint32Array(1);
    let rand = 0;
    do {
      window.crypto.getRandomValues(buffer);
      rand = buffer[0];
    } while (rand > limit);
    return rand % length;
  }

  return Math.floor(Math.random() * length);
}

export function maskPhone(nohp: string, mode: 'masked' | 'full' | 'hidden'): string {
  const clean = (nohp ?? '').trim();
  if (!clean || mode === 'hidden') return '';
  if (mode === 'full') return clean;

  if (clean.length <= 5) {
    return `${clean.slice(0, 2)}•••`;
  }
  if (clean.length <= 8) {
    return `${clean.slice(0, 3)}•••${clean.slice(-2)}`;
  }
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
}

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().slice(0, 10)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
