import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import nodemailer from 'nodemailer';
import rateLimit from 'express-rate-limit';
import { Otp, Session, User } from './models.js';

const { JWT_SECRET, SMTP_HOST, NODE_ENV } = process.env;
if (!JWT_SECRET || JWT_SECRET.length < 32) throw new Error('Set a JWT_SECRET of 32+ characters');
if (NODE_ENV === 'production' && !SMTP_HOST) throw new Error('SMTP is required in production');

const mailer = SMTP_HOST && nodemailer.createTransport({
  host: SMTP_HOST, port: Number(process.env.SMTP_PORT),
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

export const sha = v => crypto.createHash('sha256').update(v).digest('hex');
const otpHash = v => crypto.createHmac('sha256', JWT_SECRET).update(v).digest('hex');
export const fail = (res, status, message) => res.status(status).json({ message });

export async function sendOtp(email, purpose) {
  const recent = await Otp.exists({ email, purpose, sentAt: { $gt: new Date(Date.now() - 60_000) } });
  if (recent) return;
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  await Otp.findOneAndUpdate({ email, purpose },
    { codeHash: otpHash(code), attempts: 0, sentAt: new Date(), expiresAt: new Date(Date.now() + 600_000) },
    { upsert: true });
  if (!mailer) return console.log(`[DEV OTP] ${purpose} ${email}: ${code}`);
  mailer.sendMail({ from: process.env.MAIL_FROM, to: email, subject: 'Your verification code',
    text: `Your code is ${code}. It expires in 10 minutes.` }).catch(e => console.error(e.message));
}

export async function useOtp(email, purpose, code) {
  // Count the attempt atomically before comparing, so parallel guesses cannot exceed 5
  const rec = await Otp.findOneAndUpdate(
    { email, purpose, attempts: { $lt: 5 }, expiresAt: { $gt: new Date() } }, { $inc: { attempts: 1 } });
  if (!rec || rec.codeHash !== otpHash(code)) return false;
  return (await Otp.deleteOne({ _id: rec._id, codeHash: rec.codeHash })).deletedCount === 1;
}

export const accessToken = (user, session) =>
  jwt.sign({ sub: String(user._id), sid: String(session._id) }, JWT_SECRET, { expiresIn: '15m' });

export async function requireAuth(req, res, next) {
  let claims;
  try {
    claims = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), JWT_SECRET, { algorithms: ['HS256'] });
  } catch { return fail(res, 401, 'Sign in again'); }
  const live = await Session.exists({ _id: claims.sid, user: claims.sub, expiresAt: { $gt: new Date() } });
  const user = live && await User.findById(claims.sub);
  if (!user) return fail(res, 401, 'Session ended');
  req.user = user; req.sid = claims.sid;
  next();
}
export const requireRole = role => (req, res, next) =>
  req.user.role === role ? next() : fail(res, 403, 'You do not have access');

const limit = (max, extra = {}) => rateLimit({ windowMs: 15 * 60_000, limit: max,
  message: { message: 'Too many attempts. Try again in 15 minutes.' }, ...extra });
export const ipLimit = limit(50);
export const emailLimit = limit(10, { keyGenerator: req => String(req.body?.email).toLowerCase() });
