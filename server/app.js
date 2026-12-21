import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import uploadRoute from './routes/upload.js';
import analyzeRoute from './routes/analyze.js';
import chatRoute from './routes/chat.js';
import compareRoute from './routes/compare.js';
import authRoute from './routes/auth.js';
import secure from './routes/secure.js';
import documentRoute from './routes/documents.js';

export function createApp() {
  const app = express();
  const allowedOrigins = (process.env.ALLOWED_ORIGIN || '')
    .split(',').map((value) => value.trim()).filter(Boolean);

  app.set('trust proxy', 1);
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error('CORS origin is not allowed.'));
    },
    credentials: true
  }));
  app.use(express.json({ limit: '1mb' }));
  app.use(morgan('dev'));

  app.use('/me', secure);
  app.use('/api/auth', authRoute);
  app.use('/api/upload', uploadRoute);
  app.use('/api/analyze', analyzeRoute);
  app.use('/api/documents', documentRoute);
  app.use('/api/chat', chatRoute);
  app.use('/api/compare', compareRoute);
  app.get('/', (_req, res) => res.status(200).send('OK'));
  app.get('/api', (_req, res) => res.status(200).send('OK'));
  app.get('/api/health', (_req, res) => res.json({ ok: true, ts: new Date().toISOString() }));

  app.use((err, _req, res, _next) => {
    if (err?.name === 'MulterError') {
      const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      return res.status(status).json({ message: err.code === 'LIMIT_FILE_SIZE' ? 'File exceeds the 15 MB limit.' : 'Invalid file upload.' });
    }
    if (err?.message === 'Only PDF and DOCX files are allowed.') {
      return res.status(400).json({ message: err.message });
    }
    if (err?.message === 'Only image uploads are allowed') {
      return res.status(400).json({ message: err.message });
    }
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ message: 'Request body is not valid JSON.' });
    }
    if (err?.message === 'CORS origin is not allowed.') {
      return res.status(403).json({ message: err.message });
    }
    console.error('[api] request failed:', err?.message || 'Unknown error');
    return res.status(500).json({ message: 'An unexpected server error occurred.' });
  });
  return app;
}

export default createApp();
