import { useApp } from '../store';
import { FileText, HelpCircle, CheckCircle2, XCircle, Circle } from 'lucide-react';
import { cn } from '../lib/utils';

export default function TopNav() {
  const { state, setHelpOpen } = useApp();
  const { pythonReady, pythonVersion } = state;

  const isDevMode = pythonVersion === 'Dev mode';

  return (
    <header className="flex items-center h-10 px-4 gap-3 bg-slate-900 border-b border-slate-700/60 flex-shrink-0">
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 rounded bg-amber-500/20 border border-amber-500/40 flex items-center justify-center">
          <FileText size={13} className="text-amber-400" />
        </div>
        <span className="text-sm font-semibold text-white tracking-tight">Redaction Studio</span>
        <span className="text-[9px] font-mono text-slate-500 bg-slate-800 border border-slate-700 px-1.5 py-0.5 rounded">v1.0</span>
      </div>

      <div className="flex-1" />

      {/* Python status pill */}
      <div className={cn(
        'flex items-center gap-1.5 text-[10px] font-medium px-2.5 py-1 rounded-full border transition-colors',
        isDevMode  ? 'bg-slate-800 border-slate-700 text-slate-400'
          : pythonReady ? 'bg-emerald-950 border-emerald-800/60 text-emerald-400'
          : 'bg-red-950 border-red-800/60 text-red-400'
      )}>
        {isDevMode  ? <Circle size={9} />
          : pythonReady ? <CheckCircle2 size={9} />
          : <XCircle size={9} />}
        {isDevMode ? 'Dev mode' : pythonReady ? (pythonVersion || 'Python ready') : 'Python not found'}
      </div>

      <button
        onClick={() => setHelpOpen(true)}
        className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-600 px-2.5 py-1 rounded-md transition-colors"
      >
        <HelpCircle size={11} /> Help
      </button>
    </header>
  );
}
