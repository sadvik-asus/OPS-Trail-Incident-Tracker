import express from 'express';
import cors from 'cors';
import incidentRoutes from './routes/incidentRoutes.js';
import {
  errorHandler,
  notFoundHandler,
} from './middleware/errorHandler.js';

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ success: true, data: { status: 'ok' } });
});
app.use('/api/incidents', incidentRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
