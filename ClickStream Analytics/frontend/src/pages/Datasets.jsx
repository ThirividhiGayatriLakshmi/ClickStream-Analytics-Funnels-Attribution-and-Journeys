import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Eye,
  FileSpreadsheet,
  Package,
  ShoppingBag,
  Star,
  Trash2,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import { datasetsApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import PageHeader from '../components/PageHeader';
import ConfirmModal from '../components/ConfirmModal';
import DataTable from '../components/DataTable';
import StatusBadge from '../components/StatusBadge';
import { ErrorBanner, LoadingSpinner } from '../components/StateFeedback';

const DATASET_TYPES = [
  { value: 'users', title: 'users.csv', label: 'Users', color: '#8174F2', icon: Users, desc: 'user_id, name, email, registration_date, location' },
  { value: 'products', title: 'products.csv', label: 'Products', color: '#D9E2F2', icon: Package, desc: 'product_id, category, product_name, price' },
  { value: 'orders', title: 'orders.csv', label: 'Orders', color: '#36C99A', icon: ShoppingBag, desc: 'order_id, user_id, order_date, total_amount, order_status' },
  { value: 'order_items', title: 'order_items.csv', label: 'Order Items', color: '#55C9E8', icon: FileSpreadsheet, desc: 'order_id, product_id, quantity, price' },
  { value: 'events', title: 'events.csv', label: 'Events', color: '#55C9E8', icon: Database, desc: 'event_id, user_id, product_id, event_type, event_time, session_id, traffic_source, campaign' },
  { value: 'reviews', title: 'reviews.csv', label: 'Reviews', color: '#EAB96C', icon: Star, desc: 'review_id, user_id, product_id, rating' },
];

export default function Datasets() {
  const { user } = useAuth();
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [datasetType, setDatasetType] = useState('events');
  const [file, setFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [report, setReport] = useState(null);
  const [history, setHistory] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [detailData, setDetailData] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await datasetsApi.list();
      setHistory(res.items || []);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load dataset history.');
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const countsByType = useMemo(() => {
    const map = {};
    for (const item of history) {
      map[item.dataset_type] = (map[item.dataset_type] || 0) + (item.valid_rows_stored || 0);
    }
    return map;
  }, [history]);

  const handleUpload = async (previewOnly) => {
    if (!file) {
      setError('Please select a CSV file first.');
      return;
    }
    setError('');
    setSuccessMsg('');
    setUploading(true);
    setUploadProgress(22);
    const timer = setInterval(() => {
      setUploadProgress((p) => (p < 86 ? p + 12 : p));
    }, 220);

    try {
      const formData = new FormData();
      formData.append('dataset_type', datasetType);
      formData.append('replace_existing', String(replaceExisting));
      formData.append('preview_only', String(previewOnly));
      formData.append('file', file);
      const res = await datasetsApi.upload(formData);
      setUploadProgress(100);
      setReport(res);
      if (!previewOnly) {
        const msg = `Stored ${res.valid_rows_stored.toLocaleString()} cleaned rows into MongoDB (${res.dataset_type}).`;
        setSuccessMsg(msg);
        toast.success('Dataset Stored', msg);
        await loadHistory();
      } else {
        toast.info('Preview Ready', `${res.valid_rows_stored.toLocaleString()} valid rows inspected.`);
      }
    } catch (err) {
      const msg = err.response?.data?.detail || 'CSV preprocessing failed.';
      setError(msg);
      toast.error('Upload Error', msg);
    } finally {
      clearInterval(timer);
      setUploading(false);
      setTimeout(() => setUploadProgress(0), 600);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    const dropped = e.dataTransfer?.files?.[0];
    if (dropped) setFile(dropped);
  };

  const handleInspect = async (datasetId) => {
    try {
      const detail = await datasetsApi.detail(datasetId);
      setDetailData(detail);
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not inspect dataset.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await datasetsApi.remove(deleteTarget.dataset_id);
      const fname = deleteTarget.filename;
      setDeleteTarget(null);
      setSuccessMsg(`Deleted dataset '${fname}' and its MongoDB records.`);
      toast.success('Dataset Deleted', `${fname} removed from MongoDB.`);
      await loadHistory();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete dataset.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const historyColumns = [
    { key: 'dataset_type', label: 'Type', render: (v) => <StatusBadge value={v} /> },
    { key: 'filename', label: 'Filename', render: (v) => <span className="font-medium">{v}</span> },
    { key: 'total_rows_raw', label: 'Raw Rows', render: (v) => <span className="font-mono">{v?.toLocaleString()}</span> },
    { key: 'valid_rows_stored', label: 'Stored', render: (v) => <span className="font-mono font-semibold text-emerald-500">{v?.toLocaleString()}</span> },
    { key: 'duplicate_rows_removed', label: 'Duplicates Removed', render: (v) => <span className="font-mono">{v}</span> },
    { key: 'invalid_timestamps_count', label: 'Invalid Timestamps', render: (v) => <span className="font-mono">{v}</span> },
    { key: 'uploaded_by', label: 'Uploaded By' },
    { key: 'uploaded_at', label: 'Uploaded At', render: (v) => (v ? new Date(v).toLocaleString() : '—') },
    {
      key: 'actions',
      label: 'Actions',
      sortable: false,
      render: (_, row) => (
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => handleInspect(row.dataset_id)} className="btn-secondary px-2.5 py-1 text-xs">
            <Eye className="w-3.5 h-3.5" /> Inspect
          </button>
          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={() => setDeleteTarget(row)}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-2.5 py-1 text-xs font-medium text-rose-500 hover:bg-rose-500/10 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Data Operations Workspace"
        title="Dataset Ingestion &amp; Preprocessing"
        description="Validate CSV schemas, clean missing values and duplicates, standardize timestamps, and upsert records into MongoDB."
      />

      <ErrorBanner message={error} />

      {successMsg && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex items-center gap-3 text-sm text-emerald-700 dark:text-emerald-300 cs-page-enter">
          <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* 6 Dataset Identity Cards + Drag-and-Drop Zone */}
      <div className="card-surface p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Select Target Collection Schema
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Choose one of the six e-commerce datasets to inspect or store
            </p>
          </div>
          <select
            value={datasetType}
            onChange={(e) => setDatasetType(e.target.value)}
            aria-label="Target Dataset Schema"
            className="input-field max-w-[200px]"
          >
            {DATASET_TYPES.map((dt) => (
              <option key={dt.value} value={dt.value}>{dt.title}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {DATASET_TYPES.map(({ value, title, label, color, icon: Icon, desc }) => {
            const active = datasetType === value;
            const storedCount = countsByType[value] || 0;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setDatasetType(value)}
                className={`text-left p-4 rounded-2xl border transition-all relative overflow-hidden ${
                  active
                    ? 'border-[#8174F2]/60 bg-[#8174F2]/[0.08] shadow-sm'
                    : 'border-slate-200 dark:border-white/[0.06] hover:border-slate-300 dark:hover:border-white/[0.14] bg-slate-50/50 dark:bg-[#090C12]/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2.5">
                    <div
                      className="p-2 rounded-xl"
                      style={{ backgroundColor: `${color}1A`, color }}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">{label}</p>
                      <p className="text-[11px] font-mono text-slate-400">{title}</p>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {storedCount.toLocaleString()} rows
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2.5 truncate font-mono">{desc}</p>
              </button>
            );
          })}
        </div>

        {/* Drag & Drop Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-all ${
            dragActive
              ? 'border-[#55C9E8] bg-[#55C9E8]/10 scale-[1.005]'
              : 'border-slate-300 dark:border-white/[0.12] hover:border-indigo-400 dark:hover:border-[#55C9E8]/45 bg-slate-50/70 dark:bg-[#090C12]/75'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="hidden"
          />
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-500 dark:text-cyan-400 flex items-center justify-center mx-auto mb-3">
            <UploadCloud className="w-6 h-6" />
          </div>
          {file ? (
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{file.name}</p>
              <p className="text-xs font-mono text-slate-500">
                {(file.size / 1024).toFixed(1)} KB • Target: {datasetType}.csv
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Drag and drop <span className="text-indigo-500 dark:text-cyan-400 font-mono">{datasetType}.csv</span> here, or click to browse
              </p>
              <p className="text-xs text-slate-500">Supports CSV datasets up to 50 MB</p>
            </div>
          )}
        </div>

        {uploading && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-slate-500">
              <span>Validating schema and preprocessing records...</span>
              <span className="font-mono">{uploadProgress}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400 transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={replaceExisting}
              onChange={(e) => setReplaceExisting(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Replace existing records in this collection before storing
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" disabled={uploading || !file} onClick={() => handleUpload(true)} className="btn-secondary">
              <FileSpreadsheet className="w-4 h-4" />
              {uploading ? 'Processing...' : 'Preview & Validate'}
            </button>
            <button type="button" disabled={uploading || !file} onClick={() => handleUpload(false)} className="btn-primary">
              <UploadCloud className="w-4 h-4" />
              {uploading ? 'Uploading...' : 'Validate & Store in MongoDB'}
            </button>
          </div>
        </div>
      </div>

      {/* Preprocessing Report */}
      {report && (
        <div className="card-surface p-6 space-y-4 cs-page-enter">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Preprocessing Report ({report.status === 'preview' ? 'Preview Only' : 'Stored in MongoDB'})
            </h3>
            <StatusBadge value={report.dataset_type} />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#090C12]/85 border border-slate-200/70 dark:border-white/[0.06]">
              <p className="text-[11px] font-medium text-slate-500 dark:text-[#737D91]">Raw Rows</p>
              <p className="font-display text-xl font-bold mt-0.5 tabular-nums">{report.total_rows_raw.toLocaleString()}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#36C99A]/10 border border-[#36C99A]/25">
              <p className="text-[11px] font-medium text-emerald-600 dark:text-[#36C99A]">Valid Cleaned Rows</p>
              <p className="font-display text-xl font-bold text-emerald-600 dark:text-[#36C99A] mt-0.5 tabular-nums">
                {report.valid_rows_stored.toLocaleString()}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#090C12]/85 border border-slate-200/70 dark:border-white/[0.06]">
              <p className="text-[11px] font-medium text-slate-500 dark:text-[#737D91]">Duplicates Removed</p>
              <p className="font-display text-xl font-bold mt-0.5 tabular-nums">{report.duplicate_rows_removed}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#090C12]/85 border border-slate-200/70 dark:border-white/[0.06]">
              <p className="text-[11px] font-medium text-slate-500 dark:text-[#737D91]">Invalid Timestamps</p>
              <p className="font-display text-xl font-bold mt-0.5 tabular-nums">{report.invalid_timestamps_count}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#090C12]/85 border border-slate-200/70 dark:border-white/[0.06]">
              <p className="text-[11px] font-medium text-slate-500 dark:text-[#737D91]">Dropped Rows</p>
              <p className="font-display text-xl font-bold mt-0.5 tabular-nums">{report.dropped_rows}</p>
            </div>
          </div>

          {report.warnings?.length > 0 && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3.5 text-xs text-amber-700 dark:text-amber-300 space-y-1">
              {report.warnings.map((w, i) => (
                <p key={i}>• {w}</p>
              ))}
            </div>
          )}

          {Object.keys(report.missing_values || {}).length > 0 && (
            <div className="text-xs text-slate-600 dark:text-slate-300">
              <strong>Detected Missing Values:</strong>{' '}
              {Object.entries(report.missing_values).map(([k, v]) => `${k} (${v})`).join(', ')}
            </div>
          )}

          {report.preview_rows?.length > 0 && (
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-900/80 text-slate-500 uppercase">
                  <tr>
                    {report.columns.map((c) => (
                      <th key={c} className="px-3 py-2.5 whitespace-nowrap">{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {report.preview_rows.slice(0, 10).map((row, idx) => (
                    <tr key={idx} className="hover:bg-indigo-50/40 dark:hover:bg-indigo-500/[0.05]">
                      {report.columns.map((c) => (
                        <td key={c} className="px-3 py-2 whitespace-nowrap font-mono">{String(row[c] ?? '—')}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Upload History */}
      <div className="card-surface p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Upload History</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Audit trail of validated datasets in MongoDB</p>
          </div>
          {user?.role !== 'admin' && (
            <span className="text-xs text-slate-500">Note: Only Administrators can delete stored datasets.</span>
          )}
        </div>
        {loadingList ? (
          <LoadingSpinner label="Loading upload history..." />
        ) : (
          <DataTable
            columns={historyColumns}
            rows={history}
            searchPlaceholder="Search uploads by filename or type..."
            emptyText="No datasets uploaded yet."
          />
        )}
      </div>

      {/* Inspect Modal */}
      {detailData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="cs-dropdown-panel cs-modal-enter max-w-4xl w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Dataset Inspection: {detailData.metadata.filename}
                </h3>
                <p className="text-xs text-slate-500">
                  MongoDB records linked to upload: {detailData.collection_count.toLocaleString()}
                </p>
              </div>
              <button type="button" onClick={() => setDetailData(null)} className="btn-secondary p-2">
                <X className="w-4 h-4" />
              </button>
            </div>
            <pre className="text-xs bg-[#050609] text-[#55C9E8] p-4 rounded-xl overflow-x-auto border border-white/[0.08] font-mono">
              {JSON.stringify(detailData.metadata.statistics, null, 2)}
            </pre>
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-900/80">
                  <tr>
                    {detailData.metadata.columns.map((c) => (
                      <th key={c} className="px-3 py-2 whitespace-nowrap">{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {detailData.sample_records.map((rec, i) => (
                    <tr key={i}>
                      {detailData.metadata.columns.map((c) => (
                        <td key={c} className="px-3 py-2 whitespace-nowrap font-mono">{String(rec[c] ?? '—')}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Stored Dataset"
        description={`Are you sure you want to permanently remove "${deleteTarget?.filename}" and its stored records from MongoDB?`}
        confirmLabel="Delete Dataset"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
