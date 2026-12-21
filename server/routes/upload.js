import express from 'express';
import fs from 'node:fs/promises';
import multer from 'multer';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { authRequired } from '../middleware/auth.js';
import { Document, toDocumentSummary } from '../models/Document.js';

const router = express.Router();
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads'));
const allowedTypes = new Set(['auto', 'lease', 'loan', 'tos', 'employment', 'other']);
await fs.mkdir(UPLOAD_DIR, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, UPLOAD_DIR),
    filename: (_req, file, callback) => callback(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`)
  }),
  limits: { fileSize: 15 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (extension !== '.pdf' && extension !== '.docx') return callback(new Error('Only PDF and DOCX files are allowed.'));
    callback(null, true);
  }
});

router.post('/', authRequired, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'A PDF or DOCX file is required.' });
  const type = String(req.body?.docType || 'auto').trim().toLowerCase();
  if (!allowedTypes.has(type)) {
    await fs.rm(path.join(UPLOAD_DIR, req.file.filename), { force: true });
    return res.status(400).json({ message: 'Unsupported document type.' });
  }

  try {
    const document = await Document.create({
      ownerId: req.user.id,
      originalName: path.basename(req.file.originalname).slice(0, 255),
      documentType: type,
      mimeType: req.file.mimetype || 'application/octet-stream',
      fileKey: req.file.filename,
      fileSize: req.file.size,
      status: 'processing'
    });
    return res.status(201).json({ docId: String(document._id), ...toDocumentSummary(document) });
  } catch (error) {
    await fs.rm(path.join(UPLOAD_DIR, req.file.filename), { force: true }).catch(() => {});
    console.error('[upload] could not save document metadata:', error?.message || 'Unknown error');
    return res.status(500).json({ message: 'Could not save uploaded document.' });
  }
});

export default router;
