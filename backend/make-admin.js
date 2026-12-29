import mongoose from 'mongoose';
import { User } from './models.js';
await mongoose.connect(process.env.MONGODB_URI);
const r = await User.updateOne({ email: String(process.argv[2]).toLowerCase(), verified: true }, { role: 'admin' });
console.log(r.matchedCount ? 'Now an admin' : 'No verified user with that email');
await mongoose.disconnect();
