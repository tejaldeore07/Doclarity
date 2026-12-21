import mongoose from 'mongoose';

const documentSchema = new mongoose.Schema({
  ownerId: { type: String, required: true, index: true },
  originalName: { type: String, required: true, trim: true, maxlength: 255 },
  documentType: { type: String, default: 'auto', trim: true, maxlength: 80 },
  mimeType: { type: String, required: true, maxlength: 160 },
  fileKey: { type: String, required: true, unique: true, select: false },
  fileSize: { type: Number, required: true, min: 1 },
  status: { type: String, enum: ['processing', 'completed', 'failed'], default: 'processing', index: true },
  analysis: { type: mongoose.Schema.Types.Mixed, default: null },
  failureMessage: { type: String, default: null, maxlength: 500 },
  uploadedAt: { type: Date, default: Date.now, index: true },
  analyzedAt: { type: Date, default: null }
}, { timestamps: true, versionKey: false });

documentSchema.index({ ownerId: 1, uploadedAt: -1 });

export const Document = mongoose.models.Document || mongoose.model('Document', documentSchema);

export function toDocumentSummary(document, { includeAnalysis = false } = {}) {
  const value = typeof document?.toObject === 'function' ? document.toObject() : { ...document };
  delete value.fileKey;
  return {
    id: String(value._id || value.id),
    documentName: value.originalName,
    documentType: value.documentType,
    mimeType: value.mimeType,
    fileSize: value.fileSize,
    status: value.status,
    riskLevel: value.analysis?.summary?.overallRiskLevel || null,
    uploadedAt: value.uploadedAt,
    analyzedAt: value.analyzedAt,
    failureMessage: value.failureMessage || null,
    ...(includeAnalysis && value.analysis ? { analysis: value.analysis } : {})
  };
}
