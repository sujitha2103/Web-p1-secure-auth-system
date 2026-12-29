import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import routes from './routes.js';

const app = express();
app.use(helmet(), express.json({ limit: '10kb' }), cookieParser());
app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }, routes);
app.use((err, req, res, next) => {
  console.error(err.message);
  const status = err.status || (err.name === 'CastError' ? 400 : 500);
  res.status(status).json({ message: status === 500 ? 'Something went wrong' : 'Invalid request' });
});

await mongoose.connect(process.env.MONGODB_URI);
const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`API on http://localhost:${port}`));
