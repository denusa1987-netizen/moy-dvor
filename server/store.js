// Simple JSON-file store. Zero native deps -> runs anywhere.
// PROD: swap this module for Postgres/Redis. Interface stays the same.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FILE = path.join(__dirname, 'data.json');

let db = { users: {} }; // users[uid] = { state, ref, referredBy, refCount, createdAt }

function loadDisk() {
  try { db = JSON.parse(fs.readFileSync(FILE, 'utf8')); }
  catch { db = { users: {} }; }
  if (!db.users) db.users = {};
}
loadDisk();

let dirty = false;
function flush() {
  if (!dirty) return;
  dirty = false;
  fs.writeFile(FILE, JSON.stringify(db), () => {});
}
setInterval(flush, 2000);          // batched writes
process.on('SIGINT', () => { flush(); process.exit(0); });

export function getUser(uid) {
  uid = String(uid);
  if (!db.users[uid]) db.users[uid] = { state: null, referredBy: null, refCount: 0, createdAt: Date.now() };
  return db.users[uid];
}

export function saveState(uid, state) {
  const u = getUser(uid);
  u.state = state;
  dirty = true;
}

// Credit referral once. Returns bonus applied to referrer, or 0.
export function linkReferral(uid, refId) {
  uid = String(uid); refId = String(refId);
  if (uid === refId) return 0;
  const u = getUser(uid);
  if (u.referredBy) return 0;        // already referred once
  const r = db.users[refId];
  if (!r) return 0;                  // referrer must exist
  u.referredBy = refId;
  r.refCount = (r.refCount || 0) + 1;
  dirty = true;
  return 1;                          // caller grants KP bonus to both
}

export function stats() {
  const ids = Object.keys(db.users);
  return {
    users: ids.length,
    withState: ids.filter(i => db.users[i].state).length,
    referrals: ids.filter(i => db.users[i].referredBy).length
  };
}
