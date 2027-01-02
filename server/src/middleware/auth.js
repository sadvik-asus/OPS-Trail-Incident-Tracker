import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import GuestSession from '../models/GuestSession.js';
import User from '../models/User.js';

export const SESSION_COOKIE = 'opstrail_session';
export const SESSION_MAX_AGE = 60 * 60 * 1000;
export const GUEST_SESSION_COOKIE = 'opstrail_guest';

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

export function createSessionToken(userId, expiresIn = '1h') {
  return jwt.sign({}, jwtSecret(), {
    subject: userId.toString(),
    expiresIn,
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

async function findPrincipal(req) {
  const token = getCookie(req, SESSION_COOKIE);
  if (token) {
    try {
      const payload = jwt.verify(token, jwtSecret(), { algorithms: ['HS256'] });
      const userId = typeof payload === 'object' && payload ? payload.sub : null;
      if (typeof userId === 'string' && mongoose.isValidObjectId(userId)) {
        const user = await User.findById(userId).select('_id name email role createdAt');
        if (user) return { kind: 'user', id: user._id, user };
      }
    } catch (error) {
      if (error.name !== 'JsonWebTokenError' && error.name !== 'TokenExpiredError') {
        throw error;
      }
    }
  }

  const guestToken = getCookie(req, GUEST_SESSION_COOKIE);
  if (guestToken) {
    try {
      const payload = jwt.verify(guestToken, jwtSecret(), { algorithms: ['HS256'] });
      const guestId = typeof payload === 'object' && payload ? payload.sub : null;
      if (typeof guestId === 'string' && mongoose.isValidObjectId(guestId)) {
        const guest = await GuestSession.findOne({
          _id: guestId,
          expiresAt: { $gt: new Date() },
        });
        if (guest) {
          return {
            kind: 'guest',
            id: guest._id,
            expiresAt: guest.expiresAt,
            guestSession: guest,
          };
        }
      }
    } catch (error) {
      if (error.name !== 'JsonWebTokenError' && error.name !== 'TokenExpiredError') {
        throw error;
      }
    }
  }
  return null;
}

export async function optionalAuth(req, res, next) {
  try {
    const principal = await findPrincipal(req);
    if (principal) {
      req.principal = principal;
      if (principal.kind === 'user') req.user = principal.user;
      if (principal.kind === 'guest') req.guestSession = principal.guestSession;
    }
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireAuth(req, res, next) {
  return optionalAuth(req, res, (error) => {
    if (error) return next(error);
    if (!req.principal) {
      return res.status(401).json({
        success: false,
        error: { code: 401, message: 'Authentication required' },
      });
    }
    return next();
  });
}

export function requireRealUser(req, res, next) {
  if (req.principal?.kind !== 'user') {
    return res.status(403).json({
      success: false,
      error: { code: 403, message: 'This action requires a signed-in user' },
    });
  }
  return next();
}

export function requireRole(role) {
  return (req, res, next) => {
    if (req.principal?.kind !== 'user' || (req.user.role || 'responder') !== role) {
      return res.status(403).json({
        success: false,
        error: { code: 403, message: 'Insufficient permissions' },
      });
    }
    return next();
  };
}

export function clearSessionCookies(res) {
  const options = {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
  res.clearCookie(SESSION_COOKIE, options);
  res.clearCookie(GUEST_SESSION_COOKIE, options);
}

export function guestSessionCookieOptions() {
  return {
    ...sessionCookieOptions(),
    maxAge: 30 * 60 * 1000,
  };
}

export function getSessionType(req) {
  if (req.principal?.kind === 'guest') {
    return {
      type: 'guest',
      name: 'Guest',
      expiresAt: req.principal.expiresAt,
    };
  }
  if (req.principal?.kind === 'user' && req.user) {
    return {
      type: 'user',
      id: req.user._id.toString(),
      name: req.user.name?.trim() || req.user.email,
      email: req.user.email,
      role: req.user.role || 'responder',
      createdAt: req.user.createdAt,
    };
  }
  return null;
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
