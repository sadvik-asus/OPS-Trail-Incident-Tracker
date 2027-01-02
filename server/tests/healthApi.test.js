import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';

describe('health API', () => {
  it('reports the MongoDB connection and returns 503 when disconnected', async () => {
    const connected = await request(app).get('/api/health').expect(200);
    expect(connected.body).toMatchObject({
      success: true,
      data: { status: 'ok', database: 'connected' },
    });

    const originalReadyState = mongoose.connection.readyState;
    try {
      mongoose.connection.readyState = 0;
      const disconnected = await request(app).get('/api/health').expect(503);
      expect(disconnected.body).toMatchObject({
        success: false,
        data: { status: 'unavailable', database: 'disconnected' },
      });
    } finally {
      mongoose.connection.readyState = originalReadyState;
    }
  });
});
