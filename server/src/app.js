import express from 'express';
import authRoutes from './routes/authRoutes.js';
import incidentRoutes from './routes/incidentRoutes.js';
import userRoutes from './routes/userRoutes.js';
import {
  rejectCrossOriginStateChanges,
  requireAuth,
} from './middleware/auth.js';
import {
  errorHandler,
  notFoundHandler,
} from './middleware/errorHandler.js';

const app = express();

app.use(express.json());
app.use('/api', rejectCrossOriginStateChanges);

app.get('/api/health', (req, res) => {
  res.json({ success: true, data: { status: 'ok' } });
});
app.use('/api/auth', authRoutes);
app.use('/api/incidents', requireAuth, incidentRoutes);
app.use('/api/users', requireAuth, userRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
