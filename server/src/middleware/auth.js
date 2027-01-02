import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const SESSION_COOKIE = 'opstrail_session';
export const SESSION_MAX_AGE = 60 * 60 * 1000;

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  };
}

function jwtSecret() {
  if (!process.env.JWT_SECRET) {
    const error = new Error('JWT_SECRET is required');
    error.status = 500;
    throw error;
  }
  return process.env.JWT_SECRET;
}

export function createSessionToken(userId) {
  return jwt.sign({}, jwtSecret(), {
    subject: userId.toString(),
    expiresIn: '1h',
  });
}

function getCookie(req, name) {
  const cookies = req.headers.cookie || '';
  const entry = cookies
    .split(';')
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${name}=`));
  return entry ? entry.slice(name.length + 1) : null;
}

export async function requireAuth(req, res, next) {
  try {
    const token = getCookie(req, SESSION_COOKIE);
    if (!token) {
      return res.status(401).json({
        success: false,
        error: { code: 401, message: 'Authentication required' },
      });
    }

    const payload = jwt.verify(token, jwtSecret(), { algorithms: ['HS256'] });
    const userId = typeof payload === 'object' && payload ? payload.sub : null;
    if (typeof userId !== 'string' || !mongoose.isValidObjectId(userId)) {
      return res.status(401).json({
        success: false,
        error: { code: 401, message: 'Authentication required' },
      });
    }

    const user = await User.findById(userId).select('_id name email createdAt');
    if (!user) {
      return res.status(401).json({
        success: false,
        error: { code: 401, message: 'Authentication required' },
      });
    }

    req.user = user;
    return next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: { code: 401, message: 'Authentication required' },
      });
    }
    return next(error);
  }
}

export function rejectCrossOriginStateChanges(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();

  const origin = req.get('origin');
  if (!origin) {
    return res.status(403).json({
      success: false,
      error: { code: 403, message: 'Origin header is required' },
    });
  }

  try {
    const parsedOrigin = new URL(origin);
    const configuredOrigin = process.env.CLIENT_ORIGIN;
    if (
      !configuredOrigin ||
      parsedOrigin.origin !== origin ||
      parsedOrigin.origin !== configuredOrigin
    ) {
      return res.status(403).json({
        success: false,
        error: { code: 403, message: 'Cross-origin state changes are not allowed' },
      });
    }
  } catch {
    return res.status(403).json({
      success: false,
      error: { code: 403, message: 'Cross-origin state changes are not allowed' },
    });
  }

  return next();
}
