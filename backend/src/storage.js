import fs from 'fs';
import { fileURLToPath } from 'url';
import crypto from 'crypto';

const dataDir = fileURLToPath(new URL('../data/', import.meta.url));
const filePath = fileURLToPath(new URL('../data/users.json', import.meta.url));

function ensureFile() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(filePath)) fs.writeFileSync(filePath, JSON.stringify({ users: [] }, null, 2));
}

function loadDb() {
  ensureFile();
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw || '{"users": []}');
}

function saveDb(db) {
  ensureFile();
  fs.writeFileSync(filePath, JSON.stringify(db, null, 2));
}

function publicUser(user) {
  if (!user) return null;
  const { id, name, email, createdAt, updatedAt, mfaEnabled, mfaMethod } = user;
  return { id, name, email, createdAt, updatedAt, mfaEnabled, mfaMethod };
}

export const storage = {
  reset() {
    saveDb({ users: [] });
  },

  getUserByEmail(email) {
    const db = loadDb();
    return db.users.find(u => u.email.toLowerCase() === email.toLowerCase()) || null;
  },

  getUserById(id) {
    const db = loadDb();
    return db.users.find(u => u.id === id) || null;
  },

  createUser({ name, email, passwordHash }) {
    const db = loadDb();
    const now = new Date().toISOString();
    const user = {
      id: crypto.randomUUID(),
      name,
      email: email.toLowerCase(),
      passwordHash,
      createdAt: now,
      updatedAt: now,
      mfaEnabled: false,
      mfaMethod: null,
      mfaSecret: null,
      mfaTempSecret: null,
      mfaBackupCodesHash: [],
      refreshTokens: []
    };
    db.users.push(user);
    saveDb(db);
    return publicUser(user);
  },

  updateUser(id, patch) {
    const db = loadDb();
    const idx = db.users.findIndex(u => u.id === id);
    if (idx === -1) return null;
    db.users[idx] = {
      ...db.users[idx],
      ...patch,
      updatedAt: new Date().toISOString()
    };
    saveDb(db);
    return publicUser(db.users[idx]);
  },

  replaceUser(user) {
    const db = loadDb();
    const idx = db.users.findIndex(u => u.id === user.id);
    if (idx === -1) return null;
    db.users[idx] = user;
    saveDb(db);
    return publicUser(user);
  },

  setRefreshTokens(userId, tokens) {
    const db = loadDb();
    const user = db.users.find(u => u.id === userId);
    if (!user) return null;
    user.refreshTokens = tokens;
    user.updatedAt = new Date().toISOString();
    saveDb(db);
    return publicUser(user);
  },

  getRawUser(id) {
    const db = loadDb();
    return db.users.find(u => u.id === id) || null;
  },
};

export function sanitizeUser(user) {
  return publicUser(user);
}
