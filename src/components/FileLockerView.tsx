import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Eye,
  File as FileIcon,
  FileText,
  Folder,
  FolderPlus,
  Grid2X2,
  Image as ImageIcon,
  List,
  Lock,
  Music,
  Pencil,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  StickyNote,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import {
  FileCategory,
  LockerFileRecord,
  LockerFolder,
  LockerNoteRecord,
  LockerSettings,
  categorizeMime,
  createId,
  createPassphraseVerifier,
  decryptBuffer,
  decryptText,
  deriveAesKey,
  encryptBuffer,
  encryptText,
  formatBytes,
  generateSaltBase64,
  lockerDb,
  requestPersistentStorage,
} from '../utils/lockerDb';

interface FileLockerViewProps {
  onLock: () => void;
}

type SortKey = 'newest' | 'name' | 'size';

export const FileLockerView: React.FC<FileLockerViewProps> = ({ onLock }) => {
  const [loading, setLoading] = useState(true);
  const [files, setFiles] = useState<LockerFileRecord[]>([]);
  const [notes, setNotes] = useState<LockerNoteRecord[]>([]);
  const [folders, setFolders] = useState<LockerFolder[]>([]);
  const [settings, setSettings] = useState<LockerSettings>({
    id: 'primary',
    encryptionEnabled: false,
    autoLockOnHide: false,
    autoLockMinutes: 0,
  });

  // Encryption passphrase gate (only shown when user enables passphrase lock in Settings)
  const [cryptoKey, setCryptoKey] = useState<CryptoKey | null>(null);
  const [unlockPass, setUnlockPass] = useState('');
  const [unlockErr, setUnlockErr] = useState('');
  const [decryptedNotesMap, setDecryptedNotesMap] = useState<Record<string, { title: string; content: string }>>({});

  // UI Navigation
  const [category, setCategory] = useState<FileCategory>('all');
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('newest');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [dragActive, setDragActive] = useState(false);

  // Storage stats
  const [storageInfo, setStorageInfo] = useState<{ persisted: boolean; usage: number; quota: number }>({
    persisted: false,
    usage: 0,
    quota: 0,
  });

  // Modals / Drawers
  const [previewFile, setPreviewFile] = useState<{ record: LockerFileRecord; url: string; text?: string } | null>(null);
  const [noteModal, setNoteModal] = useState<{ id?: string; title: string; content: string; folderId: string | null } | null>(null);
  const [renameTarget, setRenameTarget] = useState<{ id: string; name: string } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ kind: 'file' | 'note' | 'folder'; id: string; label: string } | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [showFolderInput, setShowFolderInput] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Settings form state
  const [newPass, setNewPass] = useState('');
  const [newPassConfirm, setNewPassConfirm] = useState('');
  const [settingsMsg, setSettingsMsg] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  };

  const refreshStorage = async () => {
    const info = await requestPersistentStorage();
    setStorageInfo(info);
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [f, n, fo, s] = await Promise.all([
        lockerDb.getFiles(),
        lockerDb.getNotes(),
        lockerDb.getFolders(),
        lockerDb.getSettings(),
      ]);
      setFiles(f);
      setNotes(n);
      setFolders(fo.sort((a, b) => a.createdAt - b.createdAt));
      setSettings(s);
      await refreshStorage();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
    return () => {
      if (previewFile?.url) URL.revokeObjectURL(previewFile.url);
    };
  }, []);

  // Optional auto-lock when tab hides
  useEffect(() => {
    if (!settings.autoLockOnHide) return;
    const onVis = () => {
      if (document.hidden) onLock();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [settings.autoLockOnHide, onLock]);

  // Optional inactivity timeout
  useEffect(() => {
    if (!settings.autoLockMinutes || settings.autoLockMinutes <= 0) return;
    let timer: ReturnType<typeof setTimeout>;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => onLock(), settings.autoLockMinutes * 60 * 1000);
    };
    reset();
    const events = ['pointerdown', 'keydown', 'wheel'];
    events.forEach((ev) => window.addEventListener(ev, reset));
    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [settings.autoLockMinutes, onLock]);

  // Decrypt notes whenever key becomes available
  useEffect(() => {
    if (!cryptoKey) return;
    let active = true;
    (async () => {
      const map: Record<string, { title: string; content: string }> = {};
      for (const note of notes) {
        if (note.encrypted && note.iv) {
          try {
            const content = await decryptText(note.content, note.iv, cryptoKey);
            map[note.id] = { title: note.title, content };
          } catch {
            map[note.id] = { title: note.title, content: '[Unable to decrypt]' };
          }
        } else {
          map[note.id] = { title: note.title, content: note.content };
        }
      }
      if (active) setDecryptedNotesMap(map);
    })();
    return () => {
      active = false;
    };
  }, [cryptoKey, notes]);

  const needsUnlock = settings.encryptionEnabled && !cryptoKey;

  const handlePassphraseUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockErr('');
    if (!settings.passphraseSalt || !settings.passphraseVerifier) {
      setUnlockErr('Encryption metadata missing');
      return;
    }
    const candidate = await createPassphraseVerifier(unlockPass, settings.passphraseSalt);
    if (candidate !== settings.passphraseVerifier) {
      setUnlockErr('Incorrect passphrase');
      return;
    }
    const key = await deriveAesKey(unlockPass, settings.passphraseSalt);
    setCryptoKey(key);
    setUnlockPass('');
  };

  const handleUploadFiles = async (fileList: FileList | File[]) => {
    const arr = Array.from(fileList);
    if (!arr.length) return;
    let added = 0;
    for (const file of arr) {
      try {
        const mimeType = file.type || 'application/octet-stream';
        const now = Date.now();
        let data: Blob | ArrayBuffer = file;
        let encrypted = false;
        let iv: ArrayBuffer | undefined;

        if (settings.encryptionEnabled && cryptoKey) {
          const buf = await file.arrayBuffer();
          const enc = await encryptBuffer(buf, cryptoKey);
          data = enc.ciphertext;
          iv = enc.iv;
          encrypted = true;
        }

        const record: LockerFileRecord = {
          id: createId(),
          name: file.name,
          mimeType,
          size: file.size,
          category: categorizeMime(mimeType, file.name),
          folderId: activeFolderId,
          createdAt: now,
          updatedAt: now,
          encrypted,
          iv,
          data,
        };
        await lockerDb.saveFile(record);
        setFiles((prev) => [record, ...prev]);
        added++;
      } catch {
        showNotice(`Could not store ${file.name}`);
      }
    }
    if (added > 0) {
      showNotice(`Saved ${added} ${added === 1 ? 'file' : 'files'} offline`);
      await refreshStorage();
    }
  };

  const resolveBlob = async (rec: LockerFileRecord): Promise<Blob> => {
    if (rec.encrypted && rec.iv) {
      if (!cryptoKey) throw new Error('Passphrase required to decrypt file');
      const plain = await decryptBuffer(rec.data as ArrayBuffer, rec.iv, cryptoKey);
      return new Blob([plain], { type: rec.mimeType });
    }
    return rec.data instanceof Blob ? rec.data : new Blob([rec.data], { type: rec.mimeType });
  };

  const openPreview = async (rec: LockerFileRecord) => {
    try {
      const blob = await resolveBlob(rec);
      const url = URL.createObjectURL(blob);
      let text: string | undefined;
      if (
        rec.mimeType.startsWith('text/') ||
        ['json', 'md', 'csv', 'txt', 'js', 'ts', 'tsx', 'css', 'html', 'xml', 'log', 'py'].includes(
          rec.name.split('.').pop()?.toLowerCase() ?? ''
        )
      ) {
        if (rec.size <= 512 * 1024) {
          text = await blob.text();
        }
      }
      if (previewFile?.url) URL.revokeObjectURL(previewFile.url);
      setPreviewFile({ record: rec, url, text });
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Preview unavailable');
    }
  };

  const closePreview = () => {
    if (previewFile?.url) URL.revokeObjectURL(previewFile.url);
    setPreviewFile(null);
  };

  const downloadFile = async (rec: LockerFileRecord) => {
    try {
      const blob = await resolveBlob(rec);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = rec.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Download failed');
    }
  };

  const handleSaveNote = async () => {
    if (!noteModal) return;
    const title = noteModal.title.trim() || 'Untitled Note';
    const rawContent = noteModal.content;
    const now = Date.now();
    const id = noteModal.id ?? createId();
    const existing = notes.find((n) => n.id === id);

    let storedContent = rawContent;
    let encrypted = false;
    let iv: string | undefined;

    if (settings.encryptionEnabled && cryptoKey) {
      const enc = await encryptText(rawContent, cryptoKey);
      storedContent = enc.ciphertext;
      iv = enc.iv;
      encrypted = true;
    }

    const record: LockerNoteRecord = {
      id,
      title,
      content: storedContent,
      folderId: noteModal.folderId,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      encrypted,
      iv,
    };

    await lockerDb.saveNote(record);
    setNotes((prev) => [record, ...prev.filter((n) => n.id !== id)]);
    setDecryptedNotesMap((prev) => ({ ...prev, [id]: { title, content: rawContent } }));
    setNoteModal(null);
    showNotice('Note saved offline');
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newFolderName.trim();
    if (!name) return;
    const folder: LockerFolder = { id: createId(), name, createdAt: Date.now() };
    await lockerDb.saveFolder(folder);
    setFolders((prev) => [...prev, folder]);
    setNewFolderName('');
    setShowFolderInput(false);
    showNotice(`Created folder "${name}"`);
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget) return;
    const clean = renameTarget.name.trim();
    if (!clean) return;
    const target = files.find((f) => f.id === renameTarget.id);
    if (target) {
      const updated = { ...target, name: clean, updatedAt: Date.now() };
      await lockerDb.saveFile(updated);
      setFiles((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
      showNotice('File renamed');
    }
    setRenameTarget(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirm) return;
    if (deleteConfirm.kind === 'file') {
      await lockerDb.deleteFile(deleteConfirm.id);
      setFiles((prev) => prev.filter((f) => f.id !== deleteConfirm.id));
      if (previewFile?.record.id === deleteConfirm.id) closePreview();
      showNotice('File deleted');
      await refreshStorage();
    } else if (deleteConfirm.kind === 'note') {
      await lockerDb.deleteNote(deleteConfirm.id);
      setNotes((prev) => prev.filter((n) => n.id !== deleteConfirm.id));
      showNotice('Note deleted');
    } else if (deleteConfirm.kind === 'folder') {
      await lockerDb.deleteFolder(deleteConfirm.id);
      setFolders((prev) => prev.filter((f) => f.id !== deleteConfirm.id));
      if (activeFolderId === deleteConfirm.id) setActiveFolderId(null);
      // Reassign orphaned files to root
      for (const f of files.filter((it) => it.folderId === deleteConfirm.id)) {
        const upd = { ...f, folderId: null };
        await lockerDb.saveFile(upd);
      }
      setFiles((prev) => prev.map((f) => (f.folderId === deleteConfirm.id ? { ...f, folderId: null } : f)));
      showNotice('Folder removed');
    }
    setDeleteConfirm(null);
  };

  const handleMoveFile = async (fileId: string, folderId: string | null) => {
    const target = files.find((f) => f.id === fileId);
    if (!target) return;
    const updated = { ...target, folderId, updatedAt: Date.now() };
    await lockerDb.saveFile(updated);
    setFiles((prev) => prev.map((f) => (f.id === fileId ? updated : f)));
  };

  const handleEnableEncryption = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsMsg('');
    if (newPass.length < 4) {
      setSettingsMsg('Passphrase must be at least 4 characters');
      return;
    }
    if (newPass !== newPassConfirm) {
      setSettingsMsg('Passphrases do not match');
      return;
    }
    const salt = generateSaltBase64();
    const verifier = await createPassphraseVerifier(newPass, salt);
    const key = await deriveAesKey(newPass, salt);
    const next: LockerSettings = {
      ...settings,
      encryptionEnabled: true,
      passphraseSalt: salt,
      passphraseVerifier: verifier,
    };
    await lockerDb.saveSettings(next);
    setSettings(next);
    setCryptoKey(key);
    setNewPass('');
    setNewPassConfirm('');
    setSettingsMsg('AES-256-GCM encryption enabled for new uploads and notes.');
  };

  const handleDisableEncryption = async () => {
    const next: LockerSettings = {
      ...settings,
      encryptionEnabled: false,
      passphraseSalt: undefined,
      passphraseVerifier: undefined,
    };
    await lockerDb.saveSettings(next);
    setSettings(next);
    setCryptoKey(null);
    setSettingsMsg('Passphrase lock removed. Previously encrypted items keep their ciphertexts.');
  };

  const totalLockerBytes = useMemo(() => files.reduce((sum, f) => sum + f.size, 0), [files]);

  const filteredFiles = useMemo(() => {
    if (category === 'notes') return [];
    const q = search.trim().toLowerCase();
    const list = files.filter((f) => {
      if (category !== 'all' && f.category !== category) return false;
      if (activeFolderId !== null && f.folderId !== activeFolderId) return false;
      if (q && !f.name.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'size') return b.size - a.size;
      return b.createdAt - a.createdAt;
    });
  }, [files, category, activeFolderId, search, sortBy]);

  const filteredNotes = useMemo(() => {
    if (category !== 'all' && category !== 'notes') return [];
    const q = search.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (activeFolderId !== null && n.folderId !== activeFolderId) return false;
        const body = decryptedNotesMap[n.id]?.content ?? (n.encrypted ? '' : n.content);
        if (q && !n.title.toLowerCase().includes(q) && !body.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [notes, category, activeFolderId, search, decryptedNotesMap]);

  const iconForFile = (rec: LockerFileRecord) => {
    if (rec.category === 'images') return <ImageIcon className="w-5 h-5 text-sky-500" />;
    if (rec.mimeType.startsWith('video/')) return <Video className="w-5 h-5 text-amber-500" />;
    if (rec.mimeType.startsWith('audio/')) return <Music className="w-5 h-5 text-emerald-500" />;
    if (rec.mimeType.includes('pdf') || rec.mimeType.startsWith('text/')) return <FileText className="w-5 h-5 text-slate-500 dark:text-slate-300" />;
    return <FileIcon className="w-5 h-5 text-slate-400" />;
  };

  if (needsUnlock) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B0E17] text-slate-900 dark:text-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-sm bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-6 space-y-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sky-600 dark:text-sky-400">
              <ShieldCheck className="w-5 h-5" />
              <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Locker Locked</h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Enter your local passphrase to decrypt stored items.
            </p>
          </div>
          <form onSubmit={handlePassphraseUnlock} className="space-y-3">
            <div>
              <label htmlFor="locker-passphrase-input" className="sr-only">Passphrase</label>
              <input
                id="locker-passphrase-input"
                type="password"
                autoFocus
                value={unlockPass}
                onChange={(e) => setUnlockPass(e.target.value)}
                placeholder="Passphrase"
                className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#232C3F] text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              />
            </div>
            {unlockErr && <p className="text-xs text-rose-500">{unlockErr}</p>}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onLock}
                className="flex-1 h-10 rounded-lg border border-slate-200 dark:border-[#232C3F] text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2233]"
              >
                Back to Calc
              </button>
              <button
                type="submit"
                className="flex-1 h-10 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-sm font-medium"
              >
                Unlock
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-slate-50 dark:bg-[#0B0E17] text-slate-900 dark:text-slate-100 flex flex-col"
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragActive(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        if (e.dataTransfer.files?.length) void handleUploadFiles(e.dataTransfer.files);
      }}
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-[#1E2638] bg-white/95 dark:bg-[#0E131F]/95 backdrop-blur-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <Lock className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
          <h1 className="text-base font-semibold tracking-tight whitespace-nowrap truncate">
            File Locker
          </h1>
          <span className="hidden sm:inline text-xs text-slate-400 dark:text-slate-500 whitespace-nowrap">
            · Stored locally in Chrome
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            aria-label="Locker settings"
            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-[#232C3F] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#192235] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Settings className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Settings</span>
          </button>
          <button
            type="button"
            data-testid="lock-locker-btn"
            onClick={() => {
              closePreview();
              setCryptoKey(null);
              onLock();
            }}
            className="h-9 px-3.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
          >
            <Lock className="w-3.5 h-3.5" />
            Lock &amp; Exit
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Sidebar */}
        <aside className="lg:col-span-3 space-y-5">
          {/* Primary Actions */}
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              aria-label="Upload files to locker"
              onChange={(e) => {
                if (e.target.files?.length) void handleUploadFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-10 px-4 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-sm font-medium flex items-center justify-center gap-2"
            >
              <Upload className="w-4 h-4" />
              Add Files
            </button>
            <button
              type="button"
              onClick={() => setNoteModal({ title: '', content: '', folderId: activeFolderId })}
              className="h-10 px-4 rounded-lg border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#111622] hover:bg-slate-50 dark:hover:bg-[#1A2233] text-sm font-medium flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              New Note
            </button>
          </div>

          {/* Categories */}
          <nav aria-label="Locker categories" className="bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-2 space-y-0.5">
            {([
              ['all', 'All Items', files.length + notes.length],
              ['documents', 'Documents', files.filter((f) => f.category === 'documents').length],
              ['images', 'Images', files.filter((f) => f.category === 'images').length],
              ['media', 'Audio & Video', files.filter((f) => f.category === 'media').length],
              ['notes', 'Private Notes', notes.length],
            ] as [FileCategory, string, number][]).map(([id, label, count]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setCategory(id);
                  setActiveFolderId(null);
                }}
                className={`w-full px-3 py-2 rounded-lg text-sm flex items-center justify-between transition-colors ${
                  category === id && activeFolderId === null
                    ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 font-medium'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#192235]'
                }`}
              >
                <span>{label}</span>
                <span className="font-mono text-xs text-slate-400 tabular-nums">{count}</span>
              </button>
            ))}
          </nav>

          {/* Folders */}
          <div className="bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Folders</span>
              <button
                type="button"
                aria-label="Create folder"
                onClick={() => setShowFolderInput((s) => !s)}
                className="p-1 rounded text-slate-500 hover:text-sky-600 dark:hover:text-sky-400"
              >
                <FolderPlus className="w-4 h-4" />
              </button>
            </div>

            {showFolderInput && (
              <form onSubmit={handleCreateFolder} className="flex gap-1.5">
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="Folder name"
                  className="flex-1 h-8 px-2.5 rounded-md bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#232C3F] text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 min-w-0"
                />
                <button type="submit" className="px-2.5 h-8 rounded-md bg-sky-600 text-white text-xs font-medium">
                  Add
                </button>
              </form>
            )}

            {folders.length === 0 ? (
              <p className="text-xs text-slate-400 px-1 py-1">No custom folders yet.</p>
            ) : (
              <div className="space-y-0.5">
                {folders.map((fo) => (
                  <div key={fo.id} className="flex items-center group">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveFolderId(fo.id);
                        setCategory('all');
                      }}
                      className={`flex-1 px-2 py-1.5 rounded-lg text-sm flex items-center gap-2 min-w-0 ${
                        activeFolderId === fo.id
                          ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 font-medium'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#192235]'
                      }`}
                    >
                      <Folder className="w-4 h-4 shrink-0" />
                      <span className="truncate">{fo.name}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete folder ${fo.name}`}
                      onClick={() => setDeleteConfirm({ kind: 'folder', id: fo.id, label: fo.name })}
                      className="p-1 text-slate-400 hover:text-rose-500 opacity-0 group-hover:opacity-100 focus:opacity-100"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Storage Usage */}
          <div className="bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">Offline Storage</span>
              <span className="font-mono font-medium tabular-nums">{formatBytes(totalLockerBytes)}</span>
            </div>
            {storageInfo.quota > 0 && (
              <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-[#1D2538] overflow-hidden">
                <div
                  className="h-full bg-sky-500 rounded-full"
                  style={{ width: `${Math.min(100, Math.max(2, (storageInfo.usage / storageInfo.quota) * 100))}%` }}
                />
              </div>
            )}
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {storageInfo.quota > 0 ? `${formatBytes(storageInfo.quota)} browser quota` : 'IndexedDB local store'}
              {storageInfo.persisted ? ' · Persistent' : ''}
            </div>
            {settings.encryptionEnabled && (
              <div className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 pt-0.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                AES-256-GCM active
              </div>
            )}
          </div>
        </aside>

        {/* Main Items Stage */}
        <main className="lg:col-span-9 space-y-4">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-2.5 bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Search locker files and notes"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search files and notes…"
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#232C3F] text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              />
            </div>

            <label htmlFor="locker-sort" className="sr-only">Sort items</label>
            <select
              id="locker-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#232C3F] text-xs font-medium"
            >
              <option value="newest">Newest first</option>
              <option value="name">Name (A–Z)</option>
              <option value="size">Largest first</option>
            </select>

            <div className="flex p-0.5 rounded-lg bg-slate-100 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#1E2638]">
              <button
                type="button"
                aria-label="Grid view"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-md ${viewMode === 'grid' ? 'bg-white dark:bg-[#1C2538] text-sky-600 dark:text-sky-300' : 'text-slate-500'}`}
              >
                <Grid2X2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="List view"
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-md ${viewMode === 'list' ? 'bg-white dark:bg-[#1C2538] text-sky-600 dark:text-sky-300' : 'text-slate-500'}`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>

          {dragActive && (
            <div className="rounded-xl border-2 border-dashed border-sky-500 bg-sky-500/10 p-8 text-center text-sm font-medium text-sky-600 dark:text-sky-300">
              Drop files anywhere to save them offline in your locker.
            </div>
          )}

          {loading ? (
            <div className="bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-12 text-center text-sm text-slate-500">
              Loading local storage…
            </div>
          ) : filteredFiles.length === 0 && filteredNotes.length === 0 ? (
            <div className="bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-12 text-center space-y-3">
              <p className="text-base font-medium text-slate-800 dark:text-slate-200">
                {search ? 'No matching items found' : 'Your offline locker is empty'}
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {search
                  ? 'Try another search term or switch categories.'
                  : 'Drop files here, upload documents/media, or write a private note. Everything stays strictly on this device inside Chrome.'}
              </p>
              {!search && (
                <div className="flex items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-9 px-4 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium"
                  >
                    Upload Files
                  </button>
                  <button
                    type="button"
                    onClick={() => setNoteModal({ title: '', content: '', folderId: activeFolderId })}
                    className="h-9 px-4 rounded-lg border border-slate-200 dark:border-[#232C3F] text-xs font-medium hover:bg-slate-50 dark:hover:bg-[#1A2233]"
                  >
                    Create Note
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {/* Notes Section */}
              {filteredNotes.length > 0 && (
                <section className="space-y-2.5">
                  <h2 className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
                    Notes ({filteredNotes.length})
                  </h2>
                  <div className={viewMode === 'grid' ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3' : 'space-y-2'}>
                    {filteredNotes.map((note) => {
                      const body = decryptedNotesMap[note.id]?.content ?? (note.encrypted ? 'Encrypted note' : note.content);
                      return (
                        <div
                          key={note.id}
                          className="bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-4 flex flex-col gap-2 hover:border-slate-300 dark:hover:border-[#32405C] transition-colors"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setNoteModal({
                                  id: note.id,
                                  title: note.title,
                                  content: body,
                                  folderId: note.folderId,
                                })
                              }
                              className="flex items-center gap-2 text-left min-w-0 flex-1"
                            >
                              <StickyNote className="w-4 h-4 text-amber-500 shrink-0" />
                              <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                                {note.title}
                              </span>
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete note ${note.title}`}
                              onClick={() => setDeleteConfirm({ kind: 'note', id: note.id, label: note.title })}
                              className="p-1 text-slate-400 hover:text-rose-500"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 whitespace-pre-wrap break-words">
                            {body || 'Empty note'}
                          </p>
                          <div className="text-[11px] font-mono text-slate-400 tabular-nums mt-auto pt-1">
                            {new Date(note.updatedAt).toLocaleDateString()}
                            {note.encrypted ? ' · Encrypted' : ''}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Files Section */}
              {filteredFiles.length > 0 && (
                <section className="space-y-2.5">
                  <h2 className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
                    Files ({filteredFiles.length})
                  </h2>

                  {viewMode === 'grid' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                      {filteredFiles.map((file) => (
                        <div
                          key={file.id}
                          className="bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-4 flex flex-col gap-3 hover:border-slate-300 dark:hover:border-[#32405C] transition-colors"
                        >
                          <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-[#182032] flex items-center justify-center shrink-0">
                              {iconForFile(file)}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate" title={file.name}>
                                {file.name}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                                {formatBytes(file.size)} · {new Date(file.createdAt).toLocaleDateString()}
                                {file.encrypted ? ' · Enc' : ''}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#1E2638]">
                            {folders.length > 0 ? (
                              <select
                                aria-label={`Move ${file.name} to folder`}
                                value={file.folderId ?? ''}
                                onChange={(e) => void handleMoveFile(file.id, e.target.value || null)}
                                className="h-7 px-1.5 rounded bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#232C3F] text-[11px] max-w-[110px]"
                              >
                                <option value="">No folder</option>
                                {folders.map((fo) => (
                                  <option key={fo.id} value={fo.id}>
                                    {fo.name}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="text-[11px] text-slate-400 capitalize">{file.category}</span>
                            )}
                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                aria-label={`Preview ${file.name}`}
                                onClick={() => void openPreview(file)}
                                className="p-1.5 rounded text-slate-500 hover:text-sky-600 hover:bg-slate-100 dark:hover:bg-[#1B2335]"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Rename ${file.name}`}
                                onClick={() => setRenameTarget({ id: file.id, name: file.name })}
                                className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1B2335]"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Download ${file.name}`}
                                onClick={() => void downloadFile(file)}
                                className="p-1.5 rounded text-slate-500 hover:text-sky-600 hover:bg-slate-100 dark:hover:bg-[#1B2335]"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${file.name}`}
                                onClick={() => setDeleteConfirm({ kind: 'file', id: file.id, label: file.name })}
                                className="p-1.5 rounded text-slate-500 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-[#1B2335]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="border-b border-slate-200 dark:border-[#1E2638] text-xs text-slate-500 dark:text-slate-400">
                          <tr>
                            <th className="text-left font-medium px-4 py-2.5">Name</th>
                            <th className="text-left font-medium px-4 py-2.5 hidden sm:table-cell">Category</th>
                            <th className="text-right font-medium px-4 py-2.5">Size</th>
                            <th className="text-right font-medium px-4 py-2.5">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-[#1A2131]">
                          {filteredFiles.map((file) => (
                            <tr key={file.id} className="hover:bg-slate-50 dark:hover:bg-[#161D2D]">
                              <td className="px-4 py-2.5">
                                <button
                                  type="button"
                                  onClick={() => void openPreview(file)}
                                  className="flex items-center gap-2.5 text-left min-w-0 max-w-[280px] sm:max-w-[400px]"
                                >
                                  {iconForFile(file)}
                                  <span className="truncate font-medium">{file.name}</span>
                                </button>
                              </td>
                              <td className="px-4 py-2.5 capitalize text-slate-500 hidden sm:table-cell">
                                {file.category}
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-slate-500">
                                {formatBytes(file.size)}
                              </td>
                              <td className="px-4 py-2.5 text-right">
                                <div className="inline-flex items-center gap-1">
                                  <button type="button" aria-label={`Download ${file.name}`} onClick={() => void downloadFile(file)} className="p-1.5 text-slate-500 hover:text-sky-600">
                                    <Download className="w-3.5 h-3.5" />
                                  </button>
                                  <button type="button" aria-label={`Rename ${file.name}`} onClick={() => setRenameTarget({ id: file.id, name: file.name })} className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100">
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button type="button" aria-label={`Delete ${file.name}`} onClick={() => setDeleteConfirm({ kind: 'file', id: file.id, label: file.name })} className="p-1.5 text-slate-500 hover:text-rose-500">
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
        </main>
      </div>

      {/* File Preview Modal */}
      {previewFile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${previewFile.record.name}`}
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={closePreview}
        >
          <div
            className="w-full max-w-4xl max-h-[88vh] bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-[#1E2638] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">{previewFile.record.name}</div>
                <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                  {formatBytes(previewFile.record.size)} · {previewFile.record.mimeType}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void downloadFile(previewFile.record)}
                  className="h-8 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </button>
                <button type="button" aria-label="Close preview" onClick={closePreview} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1B2335]">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-slate-50 dark:bg-[#080B12]">
              {previewFile.record.category === 'images' ? (
                <img src={previewFile.url} alt={previewFile.record.name} className="max-h-[70vh] max-w-full object-contain rounded-lg" />
              ) : previewFile.record.mimeType.startsWith('video/') ? (
                <video src={previewFile.url} controls className="max-h-[70vh] max-w-full rounded-lg" />
              ) : previewFile.record.mimeType.startsWith('audio/') ? (
                <audio src={previewFile.url} controls className="w-full max-w-md" />
              ) : previewFile.record.mimeType === 'application/pdf' ? (
                <iframe src={previewFile.url} title={previewFile.record.name} className="w-full h-[70vh] rounded-lg border-0 bg-white" />
              ) : previewFile.text !== undefined ? (
                <pre className="w-full max-h-[70vh] overflow-auto p-4 rounded-lg bg-white dark:bg-[#0E131F] border border-slate-200 dark:border-[#1E2638] font-mono text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
                  {previewFile.text}
                </pre>
              ) : (
                <div className="text-center space-y-2 py-8">
                  <FileIcon className="w-10 h-10 text-slate-400 mx-auto" />
                  <p className="text-sm text-slate-500">Binary file stored safely offline. Use Download to open externally.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Note Editor Modal */}
      {noteModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Note editor"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setNoteModal(null)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">{noteModal.id ? 'Edit Private Note' : 'New Private Note'}</h2>
              <button type="button" aria-label="Close note editor" onClick={() => setNoteModal(null)} className="p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1B2335] rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              aria-label="Note title"
              value={noteModal.title}
              onChange={(e) => setNoteModal((m) => (m ? { ...m, title: e.target.value } : null))}
              placeholder="Title"
              className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#232C3F] text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            />
            <textarea
              rows={8}
              aria-label="Note content"
              value={noteModal.content}
              onChange={(e) => setNoteModal((m) => (m ? { ...m, content: e.target.value } : null))}
              placeholder="Write your note here…"
              className="w-full p-3 rounded-lg bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#232C3F] font-mono text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 resize-y"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setNoteModal(null)} className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-[#232C3F] text-xs font-medium">
                Cancel
              </button>
              <button type="button" onClick={() => void handleSaveNote()} className="h-9 px-4 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium">
                Save Note
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rename Modal */}
      {renameTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Rename file"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          onClick={() => setRenameTarget(null)}
        >
          <form
            onSubmit={handleRenameSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-5 space-y-3"
          >
            <h2 className="text-sm font-semibold">Rename File</h2>
            <input
              type="text"
              autoFocus
              aria-label="New file name"
              value={renameTarget.name}
              onChange={(e) => setRenameTarget((t) => (t ? { ...t, name: e.target.value } : null))}
              className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#232C3F] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRenameTarget(null)} className="h-9 px-3 rounded-lg border border-slate-200 dark:border-[#232C3F] text-xs">Cancel</button>
              <button type="submit" className="h-9 px-4 rounded-lg bg-sky-600 text-white text-xs font-medium">Rename</button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm deletion"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          onClick={() => setDeleteConfirm(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-5 space-y-3"
          >
            <h2 className="text-sm font-semibold">Delete {deleteConfirm.kind}?</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Permanently remove <strong className="text-slate-800 dark:text-slate-200">{deleteConfirm.label}</strong> from offline storage. This cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteConfirm(null)} className="h-9 px-3 rounded-lg border border-slate-200 dark:border-[#232C3F] text-xs">Cancel</button>
              <button type="button" onClick={() => void handleConfirmDelete()} className="h-9 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium">Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* Locker Settings Modal */}
      {showSettings && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Locker settings"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          onClick={() => setShowSettings(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1E2638] pb-3">
              <h2 className="text-base font-semibold">Locker Settings</h2>
              <button type="button" aria-label="Close settings" onClick={() => setShowSettings(false)} className="p-1.5 text-slate-500 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1B2335]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
                <span>Auto-lock when switching tabs</span>
                <input
                  type="checkbox"
                  checked={settings.autoLockOnHide}
                  onChange={async (e) => {
                    const next = { ...settings, autoLockOnHide: e.target.checked };
                    await lockerDb.saveSettings(next);
                    setSettings(next);
                  }}
                  className="rounded text-sky-600"
                />
              </label>

              <div className="flex items-center justify-between gap-3 text-sm">
                <label htmlFor="auto-lock-min">Inactivity auto-lock</label>
                <select
                  id="auto-lock-min"
                  value={settings.autoLockMinutes}
                  onChange={async (e) => {
                    const next = { ...settings, autoLockMinutes: Number(e.target.value) };
                    await lockerDb.saveSettings(next);
                    setSettings(next);
                  }}
                  className="h-8 px-2 rounded-md bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#232C3F] text-xs"
                >
                  <option value={0}>Off</option>
                  <option value={2}>2 minutes</option>
                  <option value={5}>5 minutes</option>
                  <option value={15}>15 minutes</option>
                </select>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-[#1E2638] space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Optional Passphrase Encryption (AES-256-GCM)
              </h3>
              {settings.encryptionEnabled ? (
                <div className="space-y-2">
                  <p className="text-xs text-emerald-600 dark:text-emerald-400">
                    Encryption is active for newly uploaded files and notes.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleDisableEncryption()}
                    className="h-8 px-3 rounded-lg border border-rose-300 dark:border-rose-800 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  >
                    Disable Passphrase Lock
                  </button>
                </div>
              ) : (
                <form onSubmit={handleEnableEncryption} className="space-y-2">
                  <input
                    type="password"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    placeholder="New passphrase (min 4 chars)"
                    className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#232C3F] text-xs"
                  />
                  <input
                    type="password"
                    value={newPassConfirm}
                    onChange={(e) => setNewPassConfirm(e.target.value)}
                    placeholder="Confirm passphrase"
                    className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#232C3F] text-xs"
                  />
                  <button type="submit" className="h-8 px-3.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium">
                    Enable Encryption
                  </button>
                </form>
              )}
              {settingsMsg && <p className="text-xs text-slate-500 dark:text-slate-400">{settingsMsg}</p>}
            </div>
          </div>
        </div>
      )}

      {/* Subtle Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
};
