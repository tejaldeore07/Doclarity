import fs from 'fs/promises';
import path from 'path';
import { randomUUID, scryptSync, timingSafeEqual } from 'crypto';
import { User } from '../models/User.js';

const DATA_DIR = path.join(process.cwd(), 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

/** Import the legacy JSON file idempotently; leave it untouched as a recovery copy. */
export async function migrateLegacyUsers() {
  await User.init();
  let raw;
  try {
    raw = await fs.readFile(USERS_FILE, 'utf8');
  } catch (error) {
    if (error?.code === 'ENOENT') return { imported: 0 };
    throw error;
  }

  let users;
  try {
    users = JSON.parse(raw);
  } catch {
    throw new Error('Legacy users.json is not valid JSON; user migration was stopped.');
  }
  if (!Array.isArray(users)) throw new Error('Legacy users.json must contain an array; user migration was stopped.');

  const operations = users.filter((user) => user && user.id && user.email).map((user) => ({
    updateOne: {
      filter: { _id: String(user.id) },
      update: { $setOnInsert: {
        _id: String(user.id),
        email: normalizeEmail(user.email),
        name: String(user.name || '').trim(),
        passwordHash: String(user.passwordHash || ''),
        provider: user.provider === 'google' ? 'google' : 'password',
        createdAt: validDate(user.createdAt)
      } },
      upsert: true
    }
  }));
  if (!operations.length) return { imported: 0 };

  const result = await User.bulkWrite(operations, { ordered: false });
  return { imported: result.upsertedCount || 0 };
}

export async function createUser({ email, password, name = '' }) {
  const normalizedEmail = normalizeEmail(email);
  const user = new User({
    _id: randomUUID(),
    email: normalizedEmail,
    name: String(name || '').trim(),
    passwordHash: hashPassword(password),
    provider: 'password'
  });
  try {
    await user.save();
  } catch (error) {
    if (error?.code === 11000) throw new Error('User already exists');
    throw error;
  }
  return sanitizeUser(user);
}

export async function createGoogleUserIfMissing({ email, name = '' }) {
  const normalizedEmail = normalizeEmail(email);
  try {
    const user = await User.findOneAndUpdate(
      { email: normalizedEmail },
      { $setOnInsert: {
        _id: randomUUID(),
        email: normalizedEmail,
        name: String(name || '').trim(),
        passwordHash: '',
        provider: 'google'
      } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
    return sanitizeUser(user);
  } catch (error) {
    if (error?.code === 11000) {
      const existing = await User.findOne({ email: normalizedEmail });
      if (existing) return sanitizeUser(existing);
    }
    throw error;
  }
}

export async function validateUser(email, password) {
  const found = await User.findOne({ email: normalizeEmail(email) }).select('+passwordHash');
  if (!found?.passwordHash || !verifyPassword(password, found.passwordHash)) return null;
  return sanitizeUser(found);
}

export async function getUserById(id) {
  if (!id) return null;
  const found = await User.findById(String(id));
  return found ? sanitizeUser(found) : null;
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function validDate(value) {
  const date = value ? new Date(value) : new Date();
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function sanitizeUser(user) {
  return {
    id: String(user._id),
    email: user.email,
    name: user.name || '',
    createdAt: new Date(user.createdAt).toISOString()
  };
}

function hashPassword(password) {
  const salt = randomUUID().replace(/-/g, '');
  const hash = scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, encoded) {
  const [salt, originalHash] = String(encoded || '').split(':');
  if (!salt || !originalHash) return false;
  const hashBuffer = Buffer.from(scryptSync(String(password), salt, 64).toString('hex'), 'utf8');
  const originalBuffer = Buffer.from(originalHash, 'utf8');
  if (hashBuffer.length !== originalBuffer.length) return false;
  return timingSafeEqual(hashBuffer, originalBuffer);
}
