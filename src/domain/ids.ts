const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
/** Largest multiple of alphabet length that fits in a byte — rejection sampling. */
const ALPHABET_MAX = Math.floor(256 / ALPHABET.length) * ALPHABET.length

export function randomInviteCode(length = 6): string {
  let out = ''
  const cryptoObj = globalThis.crypto
  if (cryptoObj?.getRandomValues) {
    while (out.length < length) {
      const bytes = new Uint8Array(length - out.length)
      cryptoObj.getRandomValues(bytes)
      for (const b of bytes) {
        if (b >= ALPHABET_MAX) continue
        out += ALPHABET[b % ALPHABET.length]
        if (out.length >= length) break
      }
    }
    return out
  }
  for (let i = 0; i < length; i += 1) {
    out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)]
  }
  return out
}

export function newId(): string {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  const bytes = new Uint8Array(16)
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes)
  else {
    for (let i = 0; i < 16; i += 1) bytes[i] = Math.floor(Math.random() * 256)
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export function nowIso(date: Date = new Date()): string {
  return date.toISOString()
}
