import React, { useEffect, useState } from 'react';
import { Download, HardDrive, RefreshCw, Wifi, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { formatBytes } from '../utils/lockerDb';

interface OfflinePanelProps {
  open: boolean;
  onClose: () => void;
}

export const OfflinePanel: React.FC<OfflinePanelProps> = ({ open, onClose }) => {
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [swState, setSwState] = useState<string>('Checking…');
  const [cachedCount, setCachedCount] = useState<number>(0);
  const [storageInfo, setStorageInfo] = useState<{ usage: number; quota: number; persisted: boolean } | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const inspectCache = async () => {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg?.active) setSwState('Active (offline ready)');
      else if (reg?.installing) setSwState('Caching assets…');
      else if (reg?.waiting) setSwState('Update ready');
      else setSwState('Registering…');
    } else {
      setSwState('Not supported in this browser');
    }

    if ('caches' in window) {
      const keys = await caches.keys();
      let total = 0;
      for (const k of keys) {
        const cache = await caches.open(k);
        const reqs = await cache.keys();
        total += reqs.length;
      }
      setCachedCount(total);
    }

    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
      setStorageInfo({ usage: est.usage ?? 0, quota: est.quota ?? 0, persisted });
    }
  };

  useEffect(() => {
    if (open) void inspectCache();
  }, [open]);

  if (!open) return null;

  const handleRefreshCache = async () => {
    setRefreshing(true);
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        await reg?.update();
      }
      if (navigator.storage?.persist) {
        await navigator.storage.persist();
      }
      await inspectCache();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Offline and install settings"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#111622] border border-slate-200 dark:border-[#232C3F] rounded-xl p-5 shadow-xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1E2638] pb-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Offline Access &amp; Install</h2>
          <button
            type="button"
            aria-label="Close offline dialog"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1B2335]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-sm">
          <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-[#1B2335]">
            <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              {isOnline ? <Wifi className="w-4 h-4 text-emerald-500" /> : <WifiOff className="w-4 h-4 text-amber-500" />}
              Network
            </span>
            <span className="font-mono text-xs text-slate-900 dark:text-slate-100">
              {isOnline ? 'Connected' : 'Offline Mode'}
            </span>
          </div>

          <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-[#1B2335]">
            <span className="text-slate-600 dark:text-slate-300">Service Worker</span>
            <span className="font-mono text-xs text-slate-900 dark:text-slate-100">{swState}</span>
          </div>

          <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-[#1B2335]">
            <span className="text-slate-600 dark:text-slate-300">Cached App Assets</span>
            <span className="font-mono text-xs text-slate-900 dark:text-slate-100 tabular-nums">
              {cachedCount} files (fonts, scripts, icons)
            </span>
          </div>

          {storageInfo && (
            <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-[#1B2335]">
              <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <HardDrive className="w-4 h-4 text-slate-400" />
                Browser Storage
              </span>
              <span className="font-mono text-xs text-slate-900 dark:text-slate-100 tabular-nums">
                {formatBytes(storageInfo.usage)} used{storageInfo.persisted ? ' · Persistent' : ''}
              </span>
            </div>
          )}

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            All fonts, scripts, styles, and icons are bundled locally inside Chrome&apos;s cache with zero external network dependencies. Load once and continue working offline for extended periods.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={handleRefreshCache}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-[#232C3F] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#192133]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Verify Cache
          </button>

          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={async () => {
                await install();
                onClose();
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              Install App
            </button>
          )}
        </div>

        {!isInstalled && isIOS && (
          <div className="rounded-lg bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-[#1E2638] p-3 text-xs text-slate-600 dark:text-slate-300">
            On iPhone or iPad: tap <strong>Share</strong> in Safari, then choose <strong>Add to Home Screen</strong> for standalone offline access.
          </div>
        )}
      </div>
    </div>
  );
};
