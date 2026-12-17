const PASSCODE_STORAGE_KEY = 'reelpulse_dev_passcode_v1';
const DEV_SESSION_KEY = 'reelpulse_dev_unlocked_v1';

interface StoredPasscodeRecord {
  salt: string;
  hash: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function computeSaltedHash(salt: string, passcode: string): Promise<string> {
  const input = `${salt}:${passcode}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return bytesToHex(new Uint8Array(digest));
  }
  // Fallback deterministic digest if Web Crypto is unavailable in non-secure context
  let h1 = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h1 ^= input.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0');
}

function generateSalt(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const buf = new Uint8Array(16);
    crypto.getRandomValues(buf);
    return bytesToHex(buf);
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 10)}`;
}

function readStoredRecord(): StoredPasscodeRecord | null {
  try {
    const raw = localStorage.getItem(PASSCODE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPasscodeRecord>;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return { salt: parsed.salt, hash: parsed.hash };
    }
    return null;
  } catch {
    return null;
  }
}

export function hasStoredDevPasscode(): boolean {
  return readStoredRecord() !== null;
}

export function isDevSessionUnlocked(): boolean {
  if (!hasStoredDevPasscode()) return false;
  try {
    return sessionStorage.getItem(DEV_SESSION_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markDevSessionUnlocked(): void {
  try {
    sessionStorage.setItem(DEV_SESSION_KEY, 'true');
  } catch {
    // ignore sessionStorage errors
  }
}

export function lockDevSession(): void {
  try {
    sessionStorage.removeItem(DEV_SESSION_KEY);
  } catch {
    // ignore sessionStorage errors
  }
}

export async function setDevPasscode(passcode: string): Promise<void> {
  const salt = generateSalt();
  const hash = await computeSaltedHash(salt, passcode);
  localStorage.setItem(PASSCODE_STORAGE_KEY, JSON.stringify({ salt, hash }));
  markDevSessionUnlocked();
}

export async function verifyDevPasscode(passcode: string): Promise<boolean> {
  const record = readStoredRecord();
  if (!record) return false;
  const candidate = await computeSaltedHash(record.salt, passcode);
  if (candidate !== record.hash) return false;
  markDevSessionUnlocked();
  return true;
}

export async function changeDevPasscode(
  currentPasscode: string,
  nextPasscode: string,
): Promise<boolean> {
  const ok = await verifyDevPasscode(currentPasscode);
  if (!ok) return false;
  await setDevPasscode(nextPasscode);
  return true;
}
