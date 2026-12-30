import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  Download,
  Eye,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  Presentation,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  deleteLocalFile,
  getLocalFile,
  saveLocalFile,
  triggerBlobDownload,
} from '../lib/fileStore';
import {
  clampStr,
  extractDocumentPreview,
  formatBytes,
  friendlyFirestoreErrorMessage,
  getFileExtension,
  makeId,
} from '../lib/utils';
import type {
  ClassRoom,
  MpiModule,
  RppDocument,
  RppStatus,
  SemesterType,
} from '../types';
import { Modal } from './Modal';

interface Props {
  uid: string;
  academicYear: string;
  rppDocs: RppDocument[];
  classes: ClassRoom[];
  mpiModules: MpiModule[];
  onRefresh: () => Promise<void>;
  onToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
  onCreateMpiFromRpp: (rpp: RppDocument) => void;
  onOpenMpi: (mpiId: string) => void;
}

const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB local IndexedDB

function FileFormatIcon({ ext }: { ext: string }) {
  const e = ext.toLowerCase();
  if (['xls', 'xlsx', 'csv'].includes(e)) {
    return <FileSpreadsheet className="w-5 h-5 text-emerald-700" />;
  }
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(e)) {
    return <FileImage className="w-5 h-5 text-sky-700" />;
  }
  if (['zip', 'rar', '7z'].includes(e)) {
    return <FileArchive className="w-5 h-5 text-amber-700" />;
  }
  if (['ppt', 'pptx'].includes(e)) {
    return <Presentation className="w-5 h-5 text-orange-700" />;
  }
  if (['pdf'].includes(e)) {
    return <FileText className="w-5 h-5 text-rose-700" />;
  }
  return <FileText className="w-5 h-5 text-indigo-700" />;
}

export function RppLibraryView({
  uid,
  academicYear,
  rppDocs,
  classes,
  mpiModules,
  onRefresh,
  onToast,
  onCreateMpiFromRpp,
  onOpenMpi,
}: Props) {
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'Semua' | RppStatus>('Semua');
  const [filterExt, setFilterExt] = useState<'Semua' | 'word' | 'pdf' | 'ppt' | 'lain'>('Semua');
  const [isDragging, setIsDragging] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RppDocument | null>(null);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [classId, setClassId] = useState('');
  const [className, setClassName] = useState('');
  const [semester, setSemester] = useState<SemesterType>('Ganjil');
  const [year, setYear] = useState(academicYear || '2026/2027');
  const [meetingCount, setMeetingCount] = useState(2);
  const [status, setStatus] = useState<RppStatus>('Siap Mengajar');
  const [objectives, setObjectives] = useState('');
  const [notes, setNotes] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [previewDoc, setPreviewDoc] = useState<RppDocument | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string>('');
  const [previewHasFile, setPreviewHasFile] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);

  useEffect(() => {
    return () => {
      if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
    };
  }, [previewBlobUrl]);

  const openCreateModal = (presetFile?: File) => {
    setEditing(null);
    setTitle(presetFile ? presetFile.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ') : '');
    setSubject(classes[0]?.subject || '');
    setClassId(classes[0]?.id || '');
    setClassName(classes[0]?.name || '');
    setSemester('Ganjil');
    setYear(academicYear || '2026/2027');
    setMeetingCount(2);
    setStatus('Siap Mengajar');
    setObjectives('');
    setNotes('');
    setTagsText('');
    setSelectedFile(presetFile ?? null);
    setFormOpen(true);
  };

  const openEditModal = (docItem: RppDocument) => {
    setEditing(docItem);
    setTitle(docItem.title);
    setSubject(docItem.subject);
    setClassId(docItem.classId);
    setClassName(docItem.className);
    setSemester(docItem.semester);
    setYear(docItem.academicYear);
    setMeetingCount(docItem.meetingCount);
    setStatus(docItem.status);
    setObjectives(docItem.objectives);
    setNotes(docItem.notes);
    setTagsText((docItem.tags || []).join(', '));
    setSelectedFile(null);
    setFormOpen(true);
  };

  const handleFilePick = (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      onToast('Ukuran file melebihi batas maksimal 25 MB.', 'error');
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 150));
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      if (dropped.size > MAX_FILE_BYTES) {
        onToast('Ukuran file melebihi batas maksimal 25 MB.', 'error');
        return;
      }
      openCreateModal(dropped);
    }
  };

  const handleSave = async () => {
    if (!title.trim() || !subject.trim()) {
      onToast('Judul RPP dan Mata Pelajaran wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      const rppId = editing?.id ?? makeId('rpp');
      let fileName = editing?.fileName ?? '';
      let fileExt = editing?.fileExt ?? '';
      let fileType = editing?.fileType ?? '';
      let fileSize = editing?.fileSize ?? 0;
      let hasLocalFile = editing?.hasLocalFile ?? false;
      let textPreview = editing?.textPreview ?? '';

      if (selectedFile) {
        await saveLocalFile(rppId, selectedFile);
        fileName = clampStr(selectedFile.name, 200);
        fileExt = getFileExtension(selectedFile.name);
        fileType = clampStr(selectedFile.type || 'application/octet-stream', 120);
        fileSize = Math.min(50000000, selectedFile.size);
        hasLocalFile = true;
        const extracted = await extractDocumentPreview(selectedFile);
        textPreview = extracted;
      }

      const tags = tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 10)
        .map((t) => t.slice(0, 32));

      const chosenClass = classes.find((c) => c.id === classId);
      const resolvedClassName = clampStr(chosenClass ? chosenClass.name : className, 80);

      const payload = {
        ownerId: uid,
        title: clampStr(title, 160),
        subject: clampStr(subject, 100),
        className: resolvedClassName,
        classId: clampStr(classId, 128),
        semester,
        academicYear: clampStr(year, 20),
        meetingCount: Math.max(1, Math.min(50, Number(meetingCount) || 1)),
        status,
        fileName,
        fileExt,
        fileType,
        fileSize,
        hasLocalFile,
        textPreview: clampStr(textPreview, 15000),
        objectives: clampStr(objectives, 1500),
        notes: clampStr(notes, 1000),
        tags,
        linkedMpiId: editing?.linkedMpiId ?? '',
      };

      const path = `rppDocuments/${rppId}`;
      if (editing) {
        try {
          await updateDoc(doc(db, 'rppDocuments', rppId), {
            ...payload,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
        onToast('Dokumen RPP berhasil diperbarui.', 'success');
      } else {
        try {
          await setDoc(doc(db, 'rppDocuments', rppId), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
        onToast(
          selectedFile
            ? 'RPP dan file berhasil diunggah & tersimpan.'
            : 'Entri RPP berhasil ditambahkan.',
          'success',
        );
      }

      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      onToast(friendlyFirestoreErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: RppDocument) => {
    try {
      await deleteLocalFile(item.id).catch(() => {});
      try {
        await deleteDoc(doc(db, 'rppDocuments', item.id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `rppDocuments/${item.id}`);
      }
      if (previewDoc?.id === item.id) {
        setPreviewDoc(null);
      }
      await onRefresh();
      onToast(`RPP "${item.title}" dihapus.`, 'info');
    } catch (err) {
      onToast(friendlyFirestoreErrorMessage(err), 'error');
    }
  };

  const handleOpenPreview = async (item: RppDocument) => {
    if (previewBlobUrl) {
      URL.revokeObjectURL(previewBlobUrl);
      setPreviewBlobUrl('');
    }
    setPreviewDoc(item);
    setPreviewLoading(true);
    setPreviewHasFile(false);
    try {
      const local = await getLocalFile(item.id);
      if (local?.blob) {
        setPreviewBlobUrl(URL.createObjectURL(local.blob));
        setPreviewHasFile(true);
      }
    } catch {
      setPreviewHasFile(false);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDownload = async (item: RppDocument) => {
    try {
      const local = await getLocalFile(item.id);
      if (local?.blob) {
        triggerBlobDownload(local.blob, local.fileName || item.fileName || 'dokumen-rpp');
        onToast(`Mengunduh ${local.fileName}...`, 'info');
        return;
      }
      if (item.textPreview) {
        const blob = new Blob([item.textPreview], { type: 'text/plain;charset=utf-8' });
        triggerBlobDownload(blob, `${item.title.replace(/\s+/g, '_')}.txt`);
        onToast('Mengunduh ringkasan teks RPP.', 'info');
        return;
      }
      onToast('File asli belum tersimpan di perangkat ini. Unggah ulang file untuk mengunduh.', 'info');
    } catch {
      onToast('Gagal mengunduh dokumen RPP.', 'error');
    }
  };

  const handleQuickStatus = async (item: RppDocument, next: RppStatus) => {
    try {
      await updateDoc(doc(db, 'rppDocuments', item.id), {
        status: next,
        updatedAt: serverTimestamp(),
      });
      await onRefresh();
      onToast(`Status RPP diubah menjadi ${next}.`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `rppDocuments/${item.id}`);
    }
  };

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rppDocs.filter((d) => {
      if (filterStatus !== 'Semua' && d.status !== filterStatus) return false;
      const ext = (d.fileExt || '').toLowerCase();
      if (filterExt === 'word' && !['doc', 'docx', 'odt', 'rtf'].includes(ext)) return false;
      if (filterExt === 'pdf' && ext !== 'pdf') return false;
      if (filterExt === 'ppt' && !['ppt', 'pptx'].includes(ext)) return false;
      if (
        filterExt === 'lain' &&
        ['doc', 'docx', 'odt', 'rtf', 'pdf', 'ppt', 'pptx'].includes(ext)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.subject.toLowerCase().includes(q) ||
        d.className.toLowerCase().includes(q) ||
        d.fileName.toLowerCase().includes(q) ||
        d.textPreview.toLowerCase().includes(q) ||
        d.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [rppDocs, search, filterStatus, filterExt]);

  return (
    <div className="space-y-6 surface-enter">
      {/* Header Action Strip */}
      <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Bank RPP &amp; Modul Ajar
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Unggah dan kelola dokumen Word (.docx/.doc), PDF, PowerPoint, Excel, gambar, maupun file lainnya hingga 25 MB per file.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openCreateModal()}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Upload className="w-4 h-4" />
          Upload RPP Baru
        </button>
      </div>

      {/* Drag & Drop Quick Upload Area */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => openCreateModal()}
        className={`rounded-2xl border-2 border-dashed p-6 transition-colors cursor-pointer flex flex-col sm:flex-row items-center justify-between gap-4 ${
          isDragging
            ? 'border-teal-400 bg-teal-50/95 text-teal-950'
            : 'border-white/40 bg-white/85 hover:bg-white/95 text-slate-800 backdrop-blur-md'
        }`}
      >
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-teal-600/15 text-teal-700 flex items-center justify-center shrink-0">
            <Upload className="w-6 h-6" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900">
              Seret &amp; lepas file RPP ke sini, atau klik untuk memilih file
            </div>
            <div className="text-xs text-slate-600 mt-0.5">
              Format didukung: DOCX, DOC, PDF, PPTX, PPT, XLSX, XLS, TXT, MD, CSV, PNG, JPG, ZIP, dan lainnya
            </div>
          </div>
        </div>
        <span className="text-xs font-mono font-semibold text-slate-500 tabular-nums shrink-0">
          Maks. 25 MB / file
        </span>
      </div>

      {/* Search & Filters */}
      <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-4 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul, mapel, nama file, atau isi dokumen..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {(['Semua', 'Draf', 'Siap Mengajar', 'Terlaksana'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterStatus === st
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <select
            value={filterExt}
            onChange={(e) => setFilterExt(e.target.value as typeof filterExt)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
            aria-label="Filter format file"
          >
            <option value="Semua">Semua Format</option>
            <option value="word">Word (DOC/DOCX)</option>
            <option value="pdf">PDF</option>
            <option value="ppt">PowerPoint</option>
            <option value="lain">Format Lain</option>
          </select>
        </div>
      </div>

      {/* Document Grid */}
      {filteredDocs.length === 0 ? (
        <div className="bg-white/95 rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
            <FileText className="w-6 h-6" />
          </div>
          <h3 className="font-display text-base font-bold text-slate-900">
            {rppDocs.length === 0 ? 'Belum ada dokumen RPP' : 'Tidak ada dokumen yang cocok'}
          </h3>
          <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
            {rppDocs.length === 0
              ? 'Mulai unggah file RPP atau Modul Ajar pertama Anda dalam format Word, PDF, presentasi, atau lainnya.'
              : 'Coba ubah kata kunci pencarian atau filter status di atas.'}
          </p>
          {rppDocs.length === 0 && (
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Unggah RPP Pertama
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredDocs.map((item) => {
            const linkedMpi =
              mpiModules.find((m) => m.id === item.linkedMpiId || m.rppId === item.id) ?? null;

            return (
              <article
                key={item.id}
                className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-5 shadow-sm flex flex-col justify-between gap-4 hover:shadow-md transition-shadow"
              >
                <div className="space-y-3">
                  {/* Unboxed quiet metadata line */}
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="truncate">
                      {item.subject} · {item.className || 'Semua Kelas'} · Sem. {item.semester}
                    </span>
                    <span className="font-mono uppercase shrink-0 text-slate-700 font-semibold">
                      .{item.fileExt || 'rpp'}
                    </span>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
                      <FileFormatIcon ext={item.fileExt || ''} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-base font-bold text-slate-900 leading-snug line-clamp-2">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1 truncate">
                        {item.fileName || 'Belum ada lampiran file'}
                        {item.fileSize > 0 ? ` · ${formatBytes(item.fileSize)}` : ''}
                      </p>
                    </div>
                  </div>

                  {item.objectives && (
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                      {item.objectives}
                    </p>
                  )}

                  {/* Status selector & tags text */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <select
                      value={item.status}
                      onChange={(e) => handleQuickStatus(item, e.target.value as RppStatus)}
                      className="text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
                      aria-label={`Status RPP ${item.title}`}
                    >
                      <option value="Draf">Draf</option>
                      <option value="Siap Mengajar">Siap Mengajar</option>
                      <option value="Terlaksana">Terlaksana</option>
                    </select>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {item.meetingCount} pertemuan
                    </span>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleOpenPreview(item)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Pratinjau
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(item)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors cursor-pointer"
                    title="Unduh file asli"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      linkedMpi ? onOpenMpi(linkedMpi.id) : onCreateMpiFromRpp(item)
                    }
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                    title={linkedMpi ? 'Buka Modul MPI Terkait' : 'Buat MPI dari RPP ini'}
                  >
                    <Presentation className="w-3.5 h-3.5" />
                    {linkedMpi ? 'Buka MPI' : 'Buat MPI'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                    aria-label="Edit RPP"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                    aria-label="Hapus RPP"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Upload / Edit Modal */}
      <Modal
        open={formOpen}
        title={editing ? 'Edit Dokumen RPP' : 'Unggah RPP / Modul Ajar Baru'}
        subtitle="File Word, PDF, PPT, Excel, gambar, maupun dokumen lainnya disimpan aman di perangkat & metadata tersinkron di akun Anda."
        onClose={() => setFormOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan & Unggah RPP'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {/* File Picker */}
          <div className="p-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900">
                {selectedFile
                  ? selectedFile.name
                  : editing?.fileName
                    ? `File saat ini: ${editing.fileName}`
                    : 'Pilih file RPP (Word, PDF, PPT, Excel, TXT, Gambar, ZIP, dll)'}
              </div>
              <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {selectedFile
                  ? `Ukuran: ${formatBytes(selectedFile.size)} · Siap diunggah`
                  : 'Mendukung semua jenis file dokumen hingga 25 MB'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {selectedFile || editing?.fileName ? 'Ganti File' : 'Pilih File'}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".doc,.docx,.pdf,.ppt,.pptx,.xls,.xlsx,.odt,.rtf,.txt,.md,.csv,.png,.jpg,.jpeg,.webp,.zip,.rar,*/*"
              onChange={(e) => handleFilePick(e.target.files?.[0])}
              className="hidden"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Judul RPP / Modul Ajar *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Modul Ajar Sistem Pernapasan Manusia"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mata Pelajaran *
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Contoh: IPA Terpadu"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kelas</label>
              {classes.length > 0 ? (
                <select
                  value={classId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setClassId(val);
                    const found = classes.find((c) => c.id === val);
                    if (found) setClassName(found.name);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  <option value="">Semua / Umum</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} — {c.subject}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="Contoh: VIII-A"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Semester</label>
              <select
                value={semester}
                onChange={(e) => setSemester(e.target.value as SemesterType)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pertemuan</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={meetingCount}
                  onChange={(e) => setMeetingCount(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as RppStatus)}
                  className="w-full px-2.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  <option value="Draf">Draf</option>
                  <option value="Siap Mengajar">Siap Mengajar</option>
                  <option value="Terlaksana">Terlaksana</option>
                </select>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tujuan Pembelajaran
              </label>
              <textarea
                rows={2}
                value={objectives}
                onChange={(e) => setObjectives(e.target.value)}
                placeholder="Ringkasan capaian / tujuan pembelajaran inti..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tahun Ajaran
              </label>
              <input
                type="text"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="2026/2027"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Label / Topik (pisahkan koma)
              </label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="Fase D, Semester 1, Praktikum"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Catatan Persiapan Mengajar
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Alat peraga, LKPD, atau catatan khusus kelas..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>
        </div>
      </Modal>

      {/* Document Preview Modal */}
      <Modal
        open={Boolean(previewDoc)}
        size="xl"
        title={previewDoc?.title || 'Pratinjau RPP'}
        subtitle={
          previewDoc
            ? `${previewDoc.fileName || 'Tanpa lampiran'} · ${previewDoc.subject} · ${previewDoc.className || 'Umum'}`
            : ''
        }
        onClose={() => setPreviewDoc(null)}
        footer={
          previewDoc && (
            <>
              <button
                type="button"
                onClick={() => handleDownload(previewDoc)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Unduh File Asli
              </button>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-sm font-semibold cursor-pointer"
              >
                Tutup
              </button>
            </>
          )
        }
      >
        {previewDoc && (
          <div className="space-y-5">
            {previewLoading ? (
              <div className="py-12 text-center text-sm text-slate-500">
                Memuat pratinjau dokumen...
              </div>
            ) : previewHasFile && previewDoc.fileExt === 'pdf' && previewBlobUrl ? (
              <iframe
                src={previewBlobUrl}
                title={`Pratinjau PDF ${previewDoc.title}`}
                className="w-full h-[60vh] rounded-xl border border-slate-200 bg-slate-100"
              />
            ) : previewHasFile &&
              ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(previewDoc.fileExt) &&
              previewBlobUrl ? (
              <div className="flex justify-center bg-slate-100 rounded-xl p-4 border border-slate-200">
                <img
                  src={previewBlobUrl}
                  alt={previewDoc.title}
                  className="max-h-[60vh] object-contain rounded-lg"
                  referrerPolicy="no-referrer"
                />
              </div>
            ) : previewDoc.textPreview ? (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 max-h-[55vh] overflow-y-auto space-y-2.5">
                <p className="text-xs font-semibold text-slate-500 pb-2 border-b border-slate-200">
                  Pratinjau Teks Dokumen ({previewDoc.fileName || 'RPP'})
                </p>
                {previewDoc.textPreview.split(/\r?\n/).map((line, i) =>
                  line.trim() ? (
                    <p key={i} className="text-sm text-slate-800 leading-relaxed">
                      {line}
                    </p>
                  ) : (
                    <div key={i} className="h-2" />
                  ),
                )}
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-8 text-center">
                <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center mx-auto mb-3">
                  <FileFormatIcon ext={previewDoc.fileExt || ''} />
                </div>
                <h4 className="font-bold text-slate-900 text-sm">
                  {previewDoc.fileName || 'Belum ada file terlampir'}
                </h4>
                <p className="text-xs text-slate-600 mt-1 max-w-md mx-auto">
                  {previewHasFile
                    ? `File .${previewDoc.fileExt} tersimpan aman di perangkat ini. Klik "Unduh File Asli" untuk membukanya dengan aplikasi yang sesuai.`
                    : 'Metadata RPP tersimpan di akun Anda. Jika file diunggah dari perangkat lain, unggah ulang file di menu Edit untuk membukanya di perangkat ini.'}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm pt-2 border-t border-slate-200">
              <div>
                <h4 className="text-xs font-bold text-slate-500 mb-1">Tujuan Pembelajaran</h4>
                <p className="text-slate-800 leading-relaxed">
                  {previewDoc.objectives || 'Belum ditambahkan.'}
                </p>
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-500 mb-1">Catatan Persiapan</h4>
                <p className="text-slate-800 leading-relaxed">
                  {previewDoc.notes || 'Tidak ada catatan tambahan.'}
                </p>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
