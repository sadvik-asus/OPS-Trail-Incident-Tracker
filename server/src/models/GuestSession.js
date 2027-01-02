import mongoose from 'mongoose';

const guestSessionSchema = new mongoose.Schema({
  expiresAt: { type: Date, required: true, expires: 0 },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model('GuestSession', guestSessionSchema);
