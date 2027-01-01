import mongoose from 'mongoose';

describe('test database setup', () => {
  it('connects to the in-memory MongoDB instance', () => {
    expect(mongoose.connection.readyState).toBe(1);
    expect(mongoose.connection.name).toBeDefined();
  });
});
