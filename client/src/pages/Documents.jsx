import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, FileText, History, Loader, RefreshCw, Trash2 } from 'lucide-react';
import { api } from '../services/api';

const formatDate = (value) => {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
};

const statusClass = {
  processing: 'bg-amber-50 text-amber-800',
  completed: 'bg-emerald-50 text-emerald-800',
  failed: 'bg-rose-50 text-rose-800'
};

export default function Documents() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deletingId, setDeletingId] = useState('');
  const navigate = useNavigate();

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/documents');
      setDocuments(Array.isArray(data?.documents) ? data.documents : []);
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Could not load your documents. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadDocuments(); }, [loadDocuments]);

  const deleteDocument = async (document) => {
    if (!window.confirm(`Delete “${document.documentName}” and its stored file?`)) return;
    setDeletingId(document.id);
    setError('');
    try {
      await api.delete(`/documents/${document.id}`);
      setDocuments((current) => current.filter((item) => item.id !== document.id));
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Could not delete this document.');
    } finally {
      setDeletingId('');
    }
  };

  return (
    <section className="min-h-[70vh] bg-slate-50 py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-primary-700"><History className="h-5 w-5" /><span className="text-sm font-semibold">Your workspace</span></div>
            <h1 className="text-3xl font-bold text-slate-900">My Documents</h1>
            <p className="mt-2 text-slate-600">Your saved uploads and analysis reports.</p>
          </div>
          <div className="flex gap-3">
            <button onClick={loadDocuments} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 font-medium text-slate-700 disabled:opacity-60">
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <Link to="/upload" className="rounded-lg bg-primary-600 px-4 py-2 font-medium text-white hover:bg-primary-700">Upload document</Link>
          </div>
        </header>

        {error && <div role="alert" className="mb-5 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-4 text-rose-800"><AlertCircle className="h-5 w-5 shrink-0" />{error}</div>}

        {loading ? (
          <div className="flex min-h-48 items-center justify-center gap-3 text-slate-600"><Loader className="h-5 w-5 animate-spin" />Loading your documents…</div>
        ) : documents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <FileText className="mx-auto h-10 w-10 text-slate-400" />
            <h2 className="mt-4 text-lg font-semibold text-slate-900">No saved documents yet</h2>
            <p className="mt-2 text-slate-600">Upload a PDF or DOCX to create your first persistent report.</p>
            <Link to="/upload" className="mt-5 inline-flex rounded-lg bg-primary-600 px-4 py-2 font-medium text-white">Upload a document</Link>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <ul className="divide-y divide-slate-200">
              {documents.map((document) => (
                <li key={document.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="rounded-lg bg-primary-50 p-2 text-primary-700"><FileText className="h-5 w-5" /></div>
                    <div className="min-w-0">
                      <h2 className="truncate font-semibold text-slate-900" title={document.documentName}>{document.documentName}</h2>
                      <p className="mt-1 text-sm text-slate-500">Uploaded {formatDate(document.uploadedAt)}</p>
                      <p className="mt-1 text-sm text-slate-600">Type: {document.documentType || 'Unknown'}{document.riskLevel ? ` · Risk: ${document.riskLevel}` : ''}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusClass[document.status] || 'bg-slate-100 text-slate-700'}`}>{document.status || 'unknown'}</span>
                    {document.status === 'completed' && <button onClick={() => navigate(`/analysis/${document.id}`)} className="rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700">View report</button>}
                    <button onClick={() => deleteDocument(document)} disabled={deletingId === document.id} aria-label={`Delete ${document.documentName}`} className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-60">
                      {deletingId === document.id ? <Loader className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
