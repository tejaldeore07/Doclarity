import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  // Keep UUID strings so existing JWT `sub` values remain valid.
  _id: { type: String, required: true },
  email: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true },
  name: { type: String, default: '', trim: true, maxlength: 120 },
  passwordHash: { type: String, default: '' },
  provider: { type: String, enum: ['password', 'google'], default: 'password' },
  createdAt: { type: Date, default: Date.now }
}, { versionKey: false });

export const User = mongoose.models.User || mongoose.model('User', userSchema);
