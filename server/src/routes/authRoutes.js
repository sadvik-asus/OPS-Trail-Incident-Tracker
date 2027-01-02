import { Router } from 'express';
import { MemoryStore, rateLimit } from 'express-rate-limit';
import {
  createGuest,
  currentUser,
  signin,
  signout,
  signup,
} from '../controllers/authController.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';

const router = Router();
function createAuthRateLimit(store) {
  return rateLimit({
    store,
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: { code: 429, message: 'Too many authentication attempts; try again later' },
    },
  });
}

const signupStore = new MemoryStore();
const signinStore = new MemoryStore();
const guestStore = new MemoryStore();
const signupRateLimit = createAuthRateLimit(signupStore);
const signinRateLimit = createAuthRateLimit(signinStore);
const guestRateLimit = createAuthRateLimit(guestStore);

export async function resetAuthRateLimits() {
  await Promise.all([
    signupStore.resetAll(),
    signinStore.resetAll(),
    guestStore.resetAll(),
  ]);
}

router.post('/signup', signupRateLimit, signup);
router.post('/signin', signinRateLimit, signin);
router.post('/guest', guestRateLimit, createGuest);
router.post('/signout', optionalAuth, signout);
router.get('/me', requireAuth, currentUser);

export default router;
