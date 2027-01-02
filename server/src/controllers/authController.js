import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import {
  createSessionToken,
  SESSION_COOKIE,
  sessionCookieOptions,
} from '../middleware/auth.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_MAX_LENGTH = 72;

function invalidRequest(message) {
  const error = new Error(message);
  error.status = 400;
  throw error;
}

function validateCredentials(email, password) {
  if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
    invalidRequest('A valid email is required');
  }
  if (
    typeof password !== 'string' ||
    password.length < 8 ||
    Buffer.byteLength(password, 'utf8') > BCRYPT_MAX_LENGTH
  ) {
    invalidRequest(`Password must be at least 8 characters and at most ${BCRYPT_MAX_LENGTH} bytes`);
  }
}

function validateName(name) {
  if (typeof name !== 'string' || !name.trim()) {
    invalidRequest('Name is required');
  }
  if (name.trim().length > 100) {
    invalidRequest('Name must be at most 100 characters');
  }
}

function publicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name?.trim() || user.email,
    email: user.email,
    createdAt: user.createdAt,
  };
}

function setSessionCookie(res, userId) {
  res.cookie(SESSION_COOKIE, createSessionToken(userId), sessionCookieOptions());
}

export async function signup(req, res, next) {
  try {
    const { name, email, password } = req.body || {};
    validateName(name);
    validateCredentials(email, password);
    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.exists({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({
        success: false,
        error: { code: 409, message: 'An account with this email already exists' },
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
    });
    setSessionCookie(res, user._id);
    return res.status(201).json({ success: true, data: publicUser(user) });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        error: { code: 409, message: 'An account with this email already exists' },
      });
    }
    return next(error);
  }
}

export async function signin(req, res, next) {
  try {
    const { email, password } = req.body || {};
    validateCredentials(email, password);

    const user = await User.findOne({ email: email.trim().toLowerCase() })
      .select('+passwordHash');
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({
        success: false,
        error: { code: 401, message: 'Invalid email or password' },
      });
    }

    setSessionCookie(res, user._id);
    return res.status(200).json({ success: true, data: publicUser(user) });
  } catch (error) {
    return next(error);
  }
}

export function signout(req, res) {
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
  return res.status(200).json({ success: true, data: null });
}

export function currentUser(req, res) {
  return res.status(200).json({ success: true, data: publicUser(req.user) });
}
