import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const PRIVATE_STORAGE_ROOT = path.resolve(process.cwd(), 'storage/private');

export function validatePdfBuffer(buffer: Buffer): { valid: boolean; reason?: string } {
  if (!buffer || buffer.length === 0) {
    return { valid: false, reason: 'File is empty' };
  }
  const header = buffer.subarray(0, 5).toString('ascii');
  if (header !== '%PDF-') {
    return { valid: false, reason: 'Invalid PDF file signature' };
  }
  return { valid: true };
}

export function savePrivateFile(
  subDir: string,
  fileName: string,
  buffer: Buffer
): { storageKey: string; checksum: string; fileSize: number } {
  const dir = path.join(PRIVATE_STORAGE_ROOT, subDir);
  fs.mkdirSync(dir, { recursive: true });
  const storageKey = `${subDir}/${fileName}`;
  fs.writeFileSync(path.join(PRIVATE_STORAGE_ROOT, storageKey), buffer);
  const checksum = crypto.createHash('sha256').update(buffer).digest('hex');
  return { storageKey, checksum, fileSize: buffer.length };
}

export function readPrivateFile(storageKey: string): Buffer {
  const fullPath = path.join(PRIVATE_STORAGE_ROOT, storageKey);
  return fs.readFileSync(fullPath);
}
