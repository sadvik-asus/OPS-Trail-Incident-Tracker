import 'dotenv/config';
import app from './src/app.js';

const PORT = process.env.PORT || 4000;

const start = async () => {
  // Connect to MongoDB lazily via app bootstrap; keep simple: connect then listen
  const { connectDB } = await import('./src/config/db.js');
  await connectDB();
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
