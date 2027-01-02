import express from 'express';
import mongoose from 'mongoose';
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
  const readyState = mongoose.connection.readyState;
  const database = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
    99: 'uninitialized',
  }[readyState] || 'unknown';
  const connected = database === 'connected';
  res.status(connected ? 200 : 503).json({
    success: connected,
    data: {
      status: connected ? 'ok' : 'unavailable',
      database,
    },
  });
});
app.use('/api/auth', authRoutes);
app.use('/api/incidents', requireAuth, incidentRoutes);
app.use('/api/users', requireAuth, userRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
