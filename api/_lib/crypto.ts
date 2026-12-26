/**
 * Constant-time HMAC-SHA256 verification using standard Web Crypto (Node 18+/22+).
 */
export async function computeHmacSha256Hex(secret: string, message: string | Uint8Array): Promise<string> {
  const enc = new TextEncoder();
  const keyData = enc.encode(secret);
  const msgData = typeof message === 'string' ? enc.encode(message) : message;

  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto SubtleCrypto is unavailable in this runtime.');
  }

  const key = await subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const safeMsg = new Uint8Array(msgData.byteLength);
  safeMsg.set(msgData);

  const sigBuf = await subtle.sign('HMAC', key, safeMsg);
  const bytes = new Uint8Array(sigBuf);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function safeEqualHex(a: string, b: string): boolean {
  const normA = a.trim().toLowerCase();
  const normB = b.trim().toLowerCase();
  if (normA.length !== normB.length || normA.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < normA.length; i++) {
    diff |= normA.charCodeAt(i) ^ normB.charCodeAt(i);
  }
  return diff === 0;
}
