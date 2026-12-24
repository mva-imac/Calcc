import { useCallback, useEffect, useRef, useState } from 'react';
import { HardDrive, Moon, Sun } from 'lucide-react';
import { AngleMode, NumberFormatMode } from './utils/mathEngine';
import { CalcHistoryEntry, lockerDb } from './utils/lockerDb';
import {
  TriggerState,
  createInitialTriggerState,
  lockLocker,
  recordEqualsClick,
  recordOtherKey,
} from './utils/lockerTrigger';
import { ScientificCalcView } from './components/ScientificCalcView';
import { GraphingView } from './components/GraphingView';
import { CalculusView } from './components/CalculusView';
import { MatrixView } from './components/MatrixView';
import { StatsView } from './components/StatsView';
import { ProgrammerView } from './components/ProgrammerView';
import { UnitsView } from './components/UnitsView';
import { OfflinePanel } from './components/OfflinePanel';
import { FileLockerView } from './components/FileLockerView';
import { useOnlineStatus } from './hooks/usePWAInstall';

type WorkspaceMode =
  | 'scientific'
  | 'graphing'
  | 'calculus'
  | 'matrix'
  | 'stats'
  | 'programmer'
  | 'units';

const PRIMARY_MODES: { id: WorkspaceMode; label: string }[] = [
  { id: 'scientific', label: 'Scientific' },
  { id: 'graphing', label: 'Graphing' },
  { id: 'calculus', label: 'Calculus' },
  { id: 'matrix', label: 'Matrix' },
  { id: 'stats', label: 'Stats' },
];

const SECONDARY_MODES: { id: WorkspaceMode; label: string }[] = [
  { id: 'programmer', label: 'Base-N & Complex' },
  { id: 'units', label: 'Units' },
];

export default function App() {
  const [dark, setDark] = useState<boolean>(() => {
    const saved = localStorage.getItem('radian_theme');
    return saved ? saved === 'dark' : true;
  });
  const [mode, setMode] = useState<WorkspaceMode>('scientific');
  const [angleMode, setAngleMode] = useState<AngleMode>(() => {
    const saved = localStorage.getItem('radian_angle');
    return saved === 'RAD' || saved === 'GRAD' ? saved : 'DEG';
  });
  const [formatMode, setFormatMode] = useState<NumberFormatMode>('STD');
  const [history, setHistory] = useState<CalcHistoryEntry[]>([]);
  const [offlineOpen, setOfflineOpen] = useState(false);
  const [trigger, setTrigger] = useState<TriggerState>(() => createInitialTriggerState());
  const triggerRef = useRef<TriggerState>(trigger);
  const isOnline = useOnlineStatus();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('radian_theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    localStorage.setItem('radian_angle', angleMode);
  }, [angleMode]);

  useEffect(() => {
    lockerDb
      .getHistory()
      .then((rows) => setHistory(rows.sort((a, b) => b.timestamp - a.timestamp).slice(0, 60)))
      .catch(() => {
        // Ignore IDB errors in restricted contexts
      });
  }, []);

  const handleAddHistory = useCallback((entry: CalcHistoryEntry) => {
    setHistory((prev) => [entry, ...prev].slice(0, 60));
    void lockerDb.saveHistoryEntry(entry);
  }, []);

  const handleDeleteHistory = useCallback((id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    void lockerDb.deleteHistoryEntry(id);
  }, []);

  const handleClearHistory = useCallback(() => {
    setHistory([]);
    void lockerDb.clearHistory();
  }, []);

  const handleEqualsTrigger = useCallback((): boolean => {
    const prev = triggerRef.current;
    const next = recordEqualsClick(prev);
    triggerRef.current = next;
    setTrigger(next);
    return next.unlocked && !prev.unlocked;
  }, []);

  const handleOtherKeyTrigger = useCallback(() => {
    const next = recordOtherKey(triggerRef.current);
    if (next !== triggerRef.current) {
      triggerRef.current = next;
      setTrigger(next);
    }
  }, []);

  const handleLockLocker = useCallback(() => {
    const next = lockLocker();
    triggerRef.current = next;
    setTrigger(next);
  }, []);

  const selectMode = useCallback(
    (nextMode: WorkspaceMode) => {
      handleOtherKeyTrigger();
      setMode(nextMode);
    },
    [handleOtherKeyTrigger]
  );

  if (trigger.unlocked) {
    return <FileLockerView onLock={handleLockLocker} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B0E17] dark:text-slate-100 flex flex-col">
      {/* Three-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-[#1E2638] bg-white/95 dark:bg-[#0E131F]/95 backdrop-blur-sm">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              selectMode('scientific');
            }}
            className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0"
          >
            Radian FX
          </a>

          <nav aria-label="Calculator modes" className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-500 dark:text-slate-400">
            {PRIMARY_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => selectMode(m.id)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  mode === m.id
                    ? 'border-sky-600 dark:border-sky-400 text-slate-900 dark:text-slate-50'
                    : 'border-transparent hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => setOfflineOpen(true)}
            className="h-8 px-3.5 rounded-lg border border-slate-200 dark:border-[#232C3F] bg-slate-50 dark:bg-[#141B2A] hover:bg-slate-100 dark:hover:bg-[#1C2538] text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <HardDrive className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            {isOnline ? 'Offline Ready' : 'Offline Mode'}
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <main id="top" className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-5 space-y-4">
        {/* Compact Workspace Utility Strip (mobile mode selector + secondary tools + theme toggle) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5 max-w-full">
            <div className="flex flex-wrap md:hidden items-center gap-1.5">
              {PRIMARY_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => selectMode(m.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 transition-colors ${
                    mode === m.id
                      ? 'bg-sky-600 border-sky-600 text-white'
                      : 'bg-white dark:bg-[#111622] border-slate-200 dark:border-[#232C3F] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {SECONDARY_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => selectMode(m.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 transition-colors ${
                  mode === m.id
                    ? 'bg-sky-600 border-sky-600 text-white'
                    : 'bg-white dark:bg-[#111622] border-slate-200 dark:border-[#232C3F] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#192235]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            onClick={() => setDark((d) => !d)}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-[#232C3F] bg-white dark:bg-[#111622] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#192235] flex items-center gap-1.5 text-xs shrink-0 transition-colors"
          >
            {dark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{dark ? 'Light' : 'Dark'}</span>
          </button>
        </div>

        {/* Active Instrument Module */}
        {mode === 'scientific' && (
          <ScientificCalcView
            angleMode={angleMode}
            onAngleModeChange={setAngleMode}
            formatMode={formatMode}
            onFormatModeChange={setFormatMode}
            history={history}
            onAddHistory={handleAddHistory}
            onDeleteHistory={handleDeleteHistory}
            onClearHistory={handleClearHistory}
            onEqualsTrigger={handleEqualsTrigger}
            onOtherKeyTrigger={handleOtherKeyTrigger}
          />
        )}
        {mode === 'graphing' && <GraphingView angleMode={angleMode} />}
        {mode === 'calculus' && <CalculusView angleMode={angleMode} />}
        {mode === 'matrix' && <MatrixView />}
        {mode === 'stats' && <StatsView />}
        {mode === 'programmer' && <ProgrammerView />}
        {mode === 'units' && <UnitsView />}
      </main>

      <footer className="max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-4 text-xs text-slate-400 dark:text-slate-500 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 dark:border-[#1B2232]">
        <span>Radian FX · Precision Scientific Workspace</span>
        <span>All assets cached locally for offline use</span>
      </footer>

      <OfflinePanel open={offlineOpen} onClose={() => setOfflineOpen(false)} />
    </div>
  );
}
