import express from 'express';
import fs from 'fs/promises';
import path from 'path';
import multer from 'multer';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

import { extractTextFromBuffer } from '../services/documentParser.js';
import { extractTextFromImage } from '../services/ocr.js';
import { analyzeWithDocumentIntelligence } from '../services/documentIntelligence.js';
import { createRagDocument } from '../services/ragStore.js';
import { authRequired } from '../middleware/auth.js';
import { Document, toDocumentSummary } from '../models/Document.js';

dotenv.config();

const router = express.Router();
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads'));
const allowedDocumentTypes = new Set(['auto', 'lease', 'loan', 'tos', 'employment', 'other']);

router.post('/', authRequired, async (req, res) => {
  let document;
  try {
    const { docId, docType } = req.body || {};
    if (!mongoose.isValidObjectId(docId)) return res.status(400).json({ message: 'A valid docId is required.' });
    const normalizedDocType = String(docType || '').trim().toLowerCase();
    if (normalizedDocType && !allowedDocumentTypes.has(normalizedDocType)) {
      return res.status(400).json({ message: 'Unsupported document type.' });
    }
    document = await Document.findOne({ _id: docId, ownerId: req.user.id }).select('+fileKey');
    if (!document) return res.status(404).json({ message: 'Document not found.' });
    if (document.status === 'completed' && document.analysis) {
      return res.json({ documentId: String(document._id), ...document.analysis });
    }

    const filePath = path.resolve(UPLOAD_DIR, document.fileKey);
    if (path.dirname(filePath) !== UPLOAD_DIR) return res.status(400).json({ message: 'Invalid stored file reference.' });
    const fileBuf = await fs.readFile(filePath);
    const { text, kind } = await extractTextFromBuffer(fileBuf);
    if (!text || text.length < 50) {
      document.status = 'failed';
      document.failureMessage = 'Could not extract readable text from document.';
      await document.save();
      return res.status(400).json({ message: 'Could not extract readable text from document.' });
    }

    const pageEstimate = estimatePages(text);
    const analysis = await analyzeWithDocumentIntelligence({
      text,
      docTypeHint: normalizedDocType || document.documentType,
      pageEstimate,
      fileKind: kind
    });

    const rag = createRagDocument({
      rawText: text,
      analysis: analysis.dashboard,
      documentName: document.originalName,
      sourceDocId: docId
    });

    const report = {
      ...analysis.dashboard,
      ...rag,
      structured: analysis.structured,
      analysisEngine: analysis.meta.engine,
      analysisMeta: analysis.meta
    };
    const detectedType = analysis.dashboard?.summary?.documentType;
    document.documentType = normalizedDocType && normalizedDocType !== 'auto'
      ? normalizedDocType
      : String(detectedType || document.documentType || 'other').slice(0, 80);
    document.status = 'completed';
    document.analysis = report;
    document.failureMessage = null;
    document.analyzedAt = new Date();
    await document.save();
    return res.json({ documentId: String(document._id), ...report });
  } catch (error) {
    if (document) {
      document.status = 'failed';
      document.failureMessage = 'Analysis failed. Check the file and try again.';
      await document.save().catch(() => {});
    }
    console.error('[ANALYZE:file] error:', error?.message || 'Unknown error');
    return res.status(error?.code === 'ENOENT' ? 404 : 500).json({
      message: error?.code === 'ENOENT' ? 'Stored document file is missing.' : 'Analysis failed. Please try again.'
    });
  }
});

const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype?.startsWith('image/') || file.mimetype === 'application/octet-stream') {
      return cb(null, true);
    }
    cb(new Error('Only image uploads are allowed'));
  }
});

router.post('/text', async (req, res) => {
  try {
    const { text, docType } = req.body || {};
    const clean = String(text || '').trim();
    if (clean.length < 30) {
      return res.status(400).json({ message: 'Please provide at least ~30 characters of text.' });
    }

    const analysis = await analyzeWithDocumentIntelligence({
      text: clean,
      docTypeHint: docType,
      pageEstimate: estimatePages(clean),
      fileKind: 'text'
    });

    const rag = createRagDocument({
      rawText: clean,
      analysis: analysis.dashboard,
      documentName: 'Quick Analysis (Text)',
      sourceDocId: null
    });

    return res.json({
      ...analysis.dashboard,
      ...rag,
      structured: analysis.structured,
      analysisEngine: analysis.meta.engine,
      analysisMeta: analysis.meta
    });
  } catch (error) {
    console.error('[ANALYZE:text] error:', error);
    return res.status(500).json({ message: 'Analysis failed', error: error?.message || 'Unknown error' });
  }
});

router.post('/image', uploadImage.single('image'), async (req, res) => {
  try {
    if (!req.file?.buffer) {
      return res.status(400).json({ message: 'No image provided' });
    }

    const rawLang = req.body?.lang || 'eng';
    const text = await extractTextFromImage(req.file.buffer, rawLang);
    if (!text || text.length < 30) {
      return res.status(400).json({ message: 'Could not extract enough text from the image.' });
    }

    const analysis = await analyzeWithDocumentIntelligence({
      text,
      docTypeHint: req.body?.docType,
      pageEstimate: estimatePages(text),
      fileKind: 'image-ocr'
    });

    const rag = createRagDocument({
      rawText: text,
      analysis: analysis.dashboard,
      documentName: 'Quick Analysis (Image)',
      sourceDocId: null
    });

    return res.json({
      ...analysis.dashboard,
      ...rag,
      structured: analysis.structured,
      analysisEngine: analysis.meta.engine,
      analysisMeta: analysis.meta
    });
  } catch (error) {
    console.error('[ANALYZE:image] error:', error);
    return res.status(500).json({ message: 'Analysis failed', error: error?.message || 'Unknown error' });
  }
});

router.get('/:docId', authRequired, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.docId)) return res.status(400).json({ message: 'Invalid document id.' });
  try {
    const document = await Document.findOne({ _id: req.params.docId, ownerId: req.user.id });
    if (!document) return res.status(404).json({ message: 'Document not found.' });
    return res.json({ document: toDocumentSummary(document, { includeAnalysis: true }) });
  } catch (error) {
    console.error('[ANALYZE:get] failed:', error?.message || 'Unknown error');
    return res.status(500).json({ message: 'Could not retrieve document.' });
  }
});

function estimatePages(text) {
  const value = String(text || '');
  const markerMatches = value.match(/\bpage\s+\d+\b/gi) || [];
  const markerEstimate = markerMatches.length;
  const charEstimate = Math.max(1, Math.ceil(value.length / 3000));
  return Math.max(markerEstimate, charEstimate);
}

export default router;
