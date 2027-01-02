import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  currentUser,
  signin,
  signout,
  signup,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
function createAuthRateLimit() {
  return rateLimit({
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

const signupRateLimit = createAuthRateLimit();
const signinRateLimit = createAuthRateLimit();

router.post('/signup', signupRateLimit, signup);
router.post('/signin', signinRateLimit, signin);
router.post('/signout', signout);
router.get('/me', requireAuth, currentUser);

export default router;
