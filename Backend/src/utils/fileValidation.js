import path from 'node:path';

export function validateSafeOriginalName(originalName) {
  if (!originalName || originalName.includes('\0')) throw new Error('Invalid original filename');
  const base = path.basename(originalName);
  if (base !== originalName || /[\\/]/.test(originalName)) throw new Error('Path traversal is not allowed');
  if ((originalName.match(/\./g) || []).length > 1) throw new Error('Double extensions are not allowed');
  if ([...originalName].some((char) => char.charCodeAt(0) < 32) || /[<>:"|?*]/.test(originalName)) throw new Error('Invalid filename characters');
  return base;
}

export function detectResumeMime(buffer, originalName) {
  const lower = originalName.toLowerCase();
  if (buffer.length < 8) return null;
  if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') return lower.endsWith('.pdf') ? 'application/pdf' : null;
  if (buffer.subarray(0, 4).toString('hex') === '504b0304' && lower.endsWith('.docx')) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  return null;
}
