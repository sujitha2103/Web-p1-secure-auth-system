import mongoose from 'mongoose';
const { Schema, model } = mongoose;

export const User = model('User', new Schema({
  name: { type: String, required: true, maxlength: 60 },
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  verified: { type: Boolean, default: false },
}, { timestamps: true }));

const otp = new Schema({
  email: String, purpose: String, codeHash: String,
  attempts: { type: Number, default: 0 },
  sentAt: Date,
  expiresAt: { type: Date, expires: 0 },
});
otp.index({ email: 1, purpose: 1 }, { unique: true });
export const Otp = model('Otp', otp);

export const Session = model('Session', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  tokenHash: { type: String, index: true },
  prevHash: { type: String, index: true },
  userAgent: String,
  expiresAt: { type: Date, expires: 0 },
}, { timestamps: true }));
