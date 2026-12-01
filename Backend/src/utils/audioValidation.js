import path from 'node:path';
import crypto from 'node:crypto';

export function validateMagic(buffer, mimeType) {
  const data = Buffer.from(buffer);
  if (mimeType === 'audio/mpeg' || mimeType === 'audio/mp3') return data.subarray(0, 3).toString('ascii') === 'ID3' || (data[0] === 0xff && (data[1] & 0xe0) === 0xe0);
  if (mimeType === 'audio/wav' || mimeType === 'audio/x-wav') return data.subarray(0, 4).toString('ascii') === 'RIFF' && data.subarray(8, 12).toString('ascii') === 'WAVE';
  if (mimeType === 'audio/webm') return data.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  if (mimeType === 'audio/ogg') return data.subarray(0, 4).toString('ascii') === 'OggS';
  if (mimeType === 'audio/mp4' || mimeType === 'audio/m4a' || mimeType === 'video/mp4') {
    return data.subarray(4, 8).toString('ascii') === 'ftyp';
  }
  return false;
}

export function extensionFromMime(mimeType) {
  return { 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/mpeg': 'mp3', 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/m4a': 'm4a', 'video/mp4': 'm4a' }[mimeType] || null;
}

export function safeRandomName(extension) { return `${crypto.randomUUID()}.${extension}`; }
export function checksum(buffer) { return crypto.createHash('sha256').update(buffer).digest('hex'); }
export function textHash(text) { return crypto.createHash('sha256').update(String(text)).digest('hex'); }
export function safeInsideStorage(storagePath, uploadDirectory) {
  const base = path.resolve(uploadDirectory);
  const target = path.resolve(storagePath);
  return target.startsWith(`${base}${path.sep}`) || target === base;
}
