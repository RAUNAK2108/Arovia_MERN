import { promises as fs } from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import { env } from '../config/env.js';

// Mirrors the original Python backend's storage abstraction: content is
// saved under an opaque storage_key, never a client-controlled path, and
// is only ever served back out through an authorized download route —
// never a public static file URL. Swapping to S3 later means adding an
// s3.js implementing the same two functions, nothing else changes.
const baseDir = path.resolve(env.LOCAL_STORAGE_DIR);

async function ensureDir() {
  await fs.mkdir(baseDir, { recursive: true });
}

// SECURITY NOTE: path.extname() operates only on the substring after the
// last '/' and last '.' in filenameHint — by construction it can never
// return a string containing '/', so storageKey below can never contain
// a path separator and path.join() below can never escape baseDir, no
// matter what filenameHint contains (including '../' sequences). The
// extra sanitization here is defense-in-depth against a pathologically
// long or odd "extension" string, not a fix for a traversal bug.
function safeExtension(filenameHint) {
  const ext = path.extname(filenameHint || '');
  if (!/^\.[a-zA-Z0-9]{1,10}$/.test(ext)) return '';
  return ext;
}

export async function saveFile(buffer, { filenameHint = 'file', contentType }) {
  await ensureDir();
  const storageKey = `${randomUUID()}${safeExtension(filenameHint)}`;
  await fs.writeFile(path.join(baseDir, storageKey), buffer);
  return storageKey;
}

export async function readFile(storageKey) {
  // Defense-in-depth: reject any storageKey that isn't exactly the shape
  // we generate ourselves (uuid + optional short extension). storageKey
  // only ever reaches this function from MedicalDocument.storageKey,
  // which clients can never set directly (see documentService.js), but
  // this closes the door even if that ever changed.
  if (!/^[0-9a-f-]{36}(\.[a-zA-Z0-9]{1,10})?$/.test(storageKey)) {
    throw new Error('Invalid storage key.');
  }
  return fs.readFile(path.join(baseDir, storageKey));
}
