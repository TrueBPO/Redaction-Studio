import { useApp } from '../store';
import { Button } from './ui/button';
import { Tooltip } from './ui/tooltip';
import { Separator } from './ui/separator';
import {
  Settings2, Search, Pencil, Undo2, ChevronLeft,
  ChevronRight, ZoomIn, ZoomOut, FileText, ChevronDown
} from 'lucide-react';
import { cn } from '../lib/utils';

export default function ActionBar() {
  const { state, dispatch, runDetect, setConfirmOpen, setupOpen, setSetupOpen } = useApp();
  const { fi, files, page, scale, drawMode, detecting, applying, history, issueMap, issueList } = state;

  const f = files[fi];
  const canDetect = fi >= 0 && f?.issueKey && !detecting && !applying;
  const nConf     = files.reduce((n, fl) => n + Object.values(fl.cands).filter(c => c.status === 'confirmed').length, 0);
  const canApply  = nConf > 0 && !detecting && !applying;

  const goPage = d => {
    if (!f) return;
    const np = page + d;
    if (np >= 1 && np <= f.pageCount) dispatch({ type: 'SET_PAGE', page: np });
  };

  const doZoom = delta =>
    dispatch({ type: 'SET_SCALE', scale: Math.max(0.5, Math.min(4.0, scale + delta)) });

  const iss = f?.issueKey ? issueMap[f.issueKey] : null;

  return (
    <div className="flex items-center h-11 px-3 gap-2 bg-white border-b border-slate-200 flex-shrink-0 shadow-sm">
      {/* Setup toggle */}
      <button
        onClick={() => setSetupOpen(v => !v)}
        className={cn(
          'flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-md border transition-colors',
          setupOpen
            ? 'bg-blue-50 border-blue-200 text-blue-700'
            : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
        )}
      >
        <Settings2 size={13} />
        Setup
        <ChevronDown size={11} className={cn('transition-transform', setupOpen && 'rotate-180')} />
      </button>

      <Separator orientation="vertical" className="h-5" />

      {/* Issue badge */}
      {iss ? (
        <div className="flex items-center gap-1.5 text-xs bg-emerald-50 border border-emerald-200 text-emerald-700 px-2.5 py-1 rounded-md font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 flex-shrink-0" />
          {iss.date}
          <span className="text-emerald-500 font-normal">·</span>
          <span>{iss.targets.length} targets</span>
        </div>
      ) : (
        <div className="text-xs text-slate-400 italic px-2">No issue matched</div>
      )}

      {/* File tabs */}
      {files.length > 0 && (
        <div className="flex items-center gap-1 ml-1">
          {files.map((file, i) => {
            const short = file.name.replace(/\.pdf$/i, '');
            const display = short.length > 18 ? '…' + short.slice(-15) : short;
            const conf    = Object.values(file.cands).filter(c => c.status === 'confirmed').length;
            const pend    = Object.values(file.cands).filter(c => c.status === 'pending').length;
            return (
              <button
                key={i}
                onClick={() => dispatch({ type: 'SELECT_FILE', fi: i })}
                className={cn(
                  'flex items-center gap-1.5 text-[10px] px-2.5 py-1 rounded-md border transition-colors max-w-[160px]',
                  i === fi
                    ? 'bg-slate-900 border-slate-900 text-white font-medium'
                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                )}
                title={file.name}
              >
                <FileText size={10} className="flex-shrink-0" />
                <span className="truncate">{display}</span>
                {pend > 0 && <span className="w-1.5 h-1.5 rounded-full bg-amber-400 flex-shrink-0" />}
                {pend === 0 && conf > 0 && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 flex-shrink-0" />}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex-1" />

      {/* Tools group */}
      <div className="flex items-center gap-1.5">
        <Tooltip content="Scan all pages for Excel targets" side="bottom">
          <Button variant="default" size="sm" disabled={!canDetect} onClick={runDetect} className="gap-1.5">
            <Search size={12} />
            {detecting ? 'Scanning…' : 'Detect'}
          </Button>
        </Tooltip>

        <Tooltip content="Draw a manual redaction box" side="bottom">
          <Button
            variant={drawMode ? 'destructive' : 'amber'}
            size="sm"
            disabled={fi < 0 || applying}
            onClick={() => dispatch({ type: 'SET_DRAW_MODE', drawMode: !drawMode })}
            className="gap-1.5"
          >
            <Pencil size={12} />
            {drawMode ? 'Drawing…' : 'Draw'}
          </Button>
        </Tooltip>

        <Tooltip content="Undo last action (Ctrl+Z)" side="bottom">
          <Button variant="secondary" size="sm" disabled={!history.length || applying}
            onClick={() => dispatch({ type: 'UNDO' })} className="gap-1.5">
            <Undo2 size={12} /> Undo
          </Button>
        </Tooltip>
      </div>

      <Separator orientation="vertical" className="h-5" />

      {/* Page nav */}
      <div className="flex items-center gap-1">
        <Button size="icon" variant="ghost" disabled={!f || page <= 1} onClick={() => goPage(-1)}>
          <ChevronLeft size={13} />
        </Button>
        <span className="text-[10px] text-slate-500 tabular-nums min-w-[46px] text-center">
          {f ? `${page} / ${f.pageCount || '?'}` : '— / —'}
        </span>
        <Button size="icon" variant="ghost" disabled={!f || page >= f.pageCount} onClick={() => goPage(1)}>
          <ChevronRight size={13} />
        </Button>
      </div>

      <Separator orientation="vertical" className="h-5" />

      {/* Zoom */}
      <div className="flex items-center gap-0.5">
        <Button size="icon" variant="ghost" onClick={() => doZoom(-0.25)}><ZoomOut size={12} /></Button>
        <span className="text-[10px] text-slate-500 tabular-nums w-9 text-center">{Math.round(scale * 100)}%</span>
        <Button size="icon" variant="ghost" onClick={() => doZoom(+0.25)}><ZoomIn size={12} /></Button>
      </div>
    </div>
  );
}
