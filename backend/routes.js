import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { User, Session, Otp } from './models.js';
import { sendOtp, useOtp, sha, fail, accessToken, requireAuth, requireRole, ipLimit, emailLimit } from './security.js';

const router = Router();
const DUMMY = bcrypt.hashSync('dummy-password', 12);
const WEEK = 7 * 24 * 3600_000;
const cookie = { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/api/auth' };
const str = v => (typeof v === 'string' ? v.trim() : '');
const mail = v => { const e = str(v).toLowerCase(); return e.length <= 254 && /^\S+@\S+\.\S+$/.test(e) ? e : ''; };
const strong = p => typeof p === 'string' && p.length >= 10 && Buffer.byteLength(p) <= 72
  && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p);
const RULE = 'Use 10+ characters with upper case, lower case and a number';
const profile = u => ({ id: u._id, name: u.name, email: u.email, role: u.role });
const newToken = () => crypto.randomBytes(48).toString('base64url');

router.use('/auth', (req, res, next) => { req.body ||= {}; next(); });

router.post('/auth/register', ipLimit, emailLimit, async (req, res) => {
  const email = mail(req.body.email), name = str(req.body.name), { password } = req.body;
  if (!email || !name || name.length > 60) return fail(res, 400, 'Enter your name and a valid email');
  if (!strong(password)) return fail(res, 400, RULE);
  const passwordHash = await bcrypt.hash(password, 12);
  try { await User.create({ name, email, passwordHash }); }
  catch (e) { if (e.code !== 11000) throw e; } // same reply, so emails cannot be discovered
  res.json({ message: 'Now sign in to verify your email. If you already had an account, use your existing password.' });
});

router.post('/auth/login', ipLimit, emailLimit, async (req, res) => {
  const email = mail(req.body.email);
  const user = email && await User.findOne({ email });
  const ok = await bcrypt.compare(String(req.body.password || ''), user?.passwordHash || DUMMY);
  if (!user || !ok) return fail(res, 401, 'Email or password is incorrect');
  await sendOtp(email, 'login');
  res.json({ message: 'Enter the code sent to your email' });
});

router.post('/auth/verify-otp', ipLimit, emailLimit, async (req, res) => {
  const email = mail(req.body.email);
  // Password is checked again so the code alone can never open a session
  const user = email && await User.findOne({ email });
  const ok = await bcrypt.compare(String(req.body.password || ''), user?.passwordHash || DUMMY);
  if (!user || !ok || !(await useOtp(email, 'login', str(req.body.code))))
    return fail(res, 401, 'Code is wrong or expired');
  if (!user.verified) await User.updateOne({ _id: user._id }, { verified: true });
  const token = newToken();
  const session = await Session.create({ user: user._id, tokenHash: sha(token),
    userAgent: str(req.headers['user-agent']).slice(0, 200), expiresAt: new Date(Date.now() + WEEK) });
  res.cookie('rt', token, { ...cookie, maxAge: WEEK })
    .json({ accessToken: accessToken(user, session), user: profile(user) });
});

router.post('/auth/refresh', async (req, res) => {
  const old = sha(String(req.cookies.rt || '')), token = newToken();
  const session = await Session.findOneAndUpdate({ tokenHash: old, expiresAt: { $gt: new Date() } },
    { tokenHash: sha(token), prevHash: old });
  if (!session) {
    await Session.deleteOne({ prevHash: old }); // a reused token suggests theft
    return fail(res, 401, 'Sign in again');
  }
  const user = await User.findById(session.user);
  if (!user) return fail(res, 401, 'Sign in again');
  res.cookie('rt', token, { ...cookie, maxAge: session.expiresAt - Date.now() })
    .json({ accessToken: accessToken(user, session), user: profile(user) });
});

router.post('/auth/logout', async (req, res) => {
  await Session.deleteOne({ tokenHash: sha(String(req.cookies.rt || '')) });
  res.clearCookie('rt', cookie).json({ message: 'Signed out' });
});

router.post('/auth/forgot-password', ipLimit, emailLimit, async (req, res) => {
  const email = mail(req.body.email);
  if (email && await User.exists({ email })) await sendOtp(email, 'reset');
  res.json({ message: 'If that account exists, a code has been sent' });
});

router.post('/auth/reset-password', ipLimit, emailLimit, async (req, res) => {
  const email = mail(req.body.email), { password } = req.body;
  if (!strong(password)) return fail(res, 400, RULE);
  if (!email || !(await useOtp(email, 'reset', str(req.body.code)))) return fail(res, 400, 'Code is wrong or expired');
  const user = await User.findOneAndUpdate({ email }, { passwordHash: await bcrypt.hash(password, 12), verified: true });
  if (user) await Session.deleteMany({ user: user._id });
  await Otp.deleteMany({ email });
  res.json({ message: 'Password changed. Sign in with your new password.' });
});

router.get('/sessions', requireAuth, async (req, res) => {
  const list = await Session.find({ user: req.user._id }).sort('-updatedAt');
  res.json(list.map(s => ({ id: s._id, userAgent: s.userAgent, lastUsed: s.updatedAt, current: String(s._id) === req.sid })));
});
router.delete('/sessions/:id', requireAuth, async (req, res) => {
  await Session.deleteOne({ _id: req.params.id, user: req.user._id });
  res.json({ message: 'Session ended' });
});

router.get('/admin/users', requireAuth, requireRole('admin'), async (req, res) =>
  res.json((await User.find().limit(200)).map(profile)));
router.patch('/admin/users/:id/role', requireAuth, requireRole('admin'), async (req, res) => {
  const role = req.body?.role;
  if (!['user', 'admin'].includes(role)) return fail(res, 400, 'Unknown role');
  if (req.params.id === String(req.user._id)) return fail(res, 400, 'You cannot change your own role');
  await User.updateOne({ _id: req.params.id }, { role });
  res.json({ message: 'Role updated' });
});
export default router;
