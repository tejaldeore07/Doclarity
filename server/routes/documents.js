import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { authRequired } from '../middleware/auth.js';
import { Document, toDocumentSummary } from '../models/Document.js';

const router = express.Router();
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads'));
router.use(authRequired);

router.get('/', async (req, res) => {
  const rawLimit = Number(req.query.limit || 50);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 100) : 50;
  try {
    const documents = await Document.find({ ownerId: req.user.id })
      .sort({ uploadedAt: -1 }).limit(limit);
    return res.json({ documents: documents.map(toDocumentSummary) });
  } catch (error) {
    console.error('[documents:list] failed:', error?.message || 'Unknown error');
    return res.status(500).json({ message: 'Could not load your documents.' });
  }
});

router.get('/:documentId', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.documentId)) return res.status(400).json({ message: 'Invalid document id.' });
  try {
    const document = await Document.findOne({ _id: req.params.documentId, ownerId: req.user.id });
    if (!document) return res.status(404).json({ message: 'Document not found.' });
    return res.json({ document: toDocumentSummary(document, { includeAnalysis: true }) });
  } catch (error) {
    console.error('[documents:get] failed:', error?.message || 'Unknown error');
    return res.status(500).json({ message: 'Could not load document.' });
  }
});

router.delete('/:documentId', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.documentId)) return res.status(400).json({ message: 'Invalid document id.' });
  try {
    const current = await Document.findOne({ _id: req.params.documentId, ownerId: req.user.id }).select('+fileKey');
    if (!current) return res.status(404).json({ message: 'Document not found.' });
    const fileKey = String(current.fileKey || '');
    if (!/^[0-9a-f-]{36}\.(pdf|docx)$/i.test(fileKey)) {
      return res.status(500).json({ message: 'Stored file reference is invalid; document was not deleted.' });
    }
    const filePath = path.resolve(UPLOAD_DIR, fileKey);
    if (path.dirname(filePath) !== UPLOAD_DIR) {
      return res.status(500).json({ message: 'Stored file reference is invalid; document was not deleted.' });
    }
    try {
      await fs.rm(filePath, { force: true });
    } catch (error) {
      console.error('[documents:delete] file cleanup failed:', error?.message || 'Unknown error');
      return res.status(500).json({ message: 'Could not delete the stored file; the document record was kept.' });
    }
    const document = await Document.findOneAndDelete({ _id: req.params.documentId, ownerId: req.user.id });
    if (!document) return res.status(404).json({ message: 'Document not found.' });
    return res.json({ ok: true, id: String(document._id) });
  } catch (error) {
    console.error('[documents:delete] failed:', error?.message || 'Unknown error');
    return res.status(500).json({ message: 'Could not delete document.' });
  }
});

export default router;
