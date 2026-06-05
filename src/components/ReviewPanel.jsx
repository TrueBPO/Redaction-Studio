import { useApp } from '../store';
import { Badge } from './ui/badge';
import { cn } from '../lib/utils';
import { Check, X, RotateCcw, AlertCircle, ChevronDown } from 'lucide-react';

export default function ReviewPanel() {
  const { state, dispatch } = useApp();
  const { fi, files, issueMap, issueList, selId, page } = state;

  const f   = fi >= 0 ? files[fi] : null;
  const iss = f?.issueKey ? issueMap[f.issueKey] : null;

  const setCand = (id, status) => {
    const prev = f.cands[id].status;
    dispatch({ type: 'SET_CAND_STATUS', fi, id, status });
    dispatch({ type: 'PUSH_HISTORY', entry: { type: 'status', fi, id, prev } });
  };

  const bulk = mode => dispatch({ type: 'BULK_STATUS', fi, mode });

  const jumpTo = (id, pg) => {
    if (pg !== page) dispatch({ type: 'SET_PAGE', page: pg });
    dispatch({ type: 'SET_SEL_ID', selId: id });
  };

  const typeVariant = { phone: 'phone', name: 'name', address: 'address', other: 'other', manual: 'manual' };

  // Group targets by page
  const byPage = {};
  iss?.targets.forEach((t, ti) => {
    const pg = t.page || '?';
    if (!byPage[pg]) byPage[pg] = [];
    byPage[pg].push({ t, ti });
  });
  const manuals = Object.values(f?.cands || {}).filter(c => c.isManual);

  return (
    <aside className="w-80 flex-shrink-0 flex flex-col bg-slate-50 border-l border-slate-200 overflow-hidden">

      {/* Panel header */}
      <div className="px-3 py-2.5 bg-white border-b border-slate-200 flex-shrink-0">
        {/* Issue picker when unmatched */}
        {f && !f.issueKey && issueList.length > 0 ? (
          <div className="flex items-center gap-2">
            <AlertCircle size={13} className="text-amber-500 flex-shrink-0" />
            <div className="relative flex-1">
              <select
                defaultValue=""
                onChange={e => {
                  if (!e.target.value) return;
                  dispatch({ type: 'SET_FILE_ISSUE', fi, issueKey: e.target.value });
                  dispatch({ type: 'SET_SEL_ID', selId: null });
                }}
                className="w-full h-7 pl-2 pr-6 text-xs border border-amber-300 rounded-md bg-white appearance-none focus:outline-none focus:ring-1 focus:ring-amber-400"
              >
                <option value="">— select matching issue —</option>
                {issueList.map(i => (
                  <option key={i.dateKey} value={i.dateKey}>{i.date} | {i.targets.length} targets</option>
                ))}
              </select>
              <ChevronDown size={9} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-amber-500 pointer-events-none" />
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-700">
                {iss ? `${iss.targets.length} target${iss.targets.length !== 1 ? 's' : ''}` : 'Targets'}
              </p>
              {iss && <p className="text-[10px] text-slate-400 mt-0.5">{iss.date} · OCLC {iss.oclc}</p>}
            </div>
            {iss && (
              <div className="flex gap-1">
                <button onClick={() => bulk('confirm')} className="text-[9px] px-2 py-1 rounded bg-emerald-50 text-emerald-600 border border-emerald-200 hover:bg-emerald-100 font-medium transition-colors">✓ All</button>
                <button onClick={() => bulk('reject')}  className="text-[9px] px-2 py-1 rounded bg-red-50 text-red-500 border border-red-200 hover:bg-red-100 font-medium transition-colors">✗ All</button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Cards */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-4">
        {!iss ? (
          <p className="text-center text-[11px] text-slate-400 mt-6 px-4">
            {Object.keys(issueMap).length ? 'Select the matching issue in Setup.' : 'Load Excel to see redaction targets.'}
          </p>
        ) : (
          <>
            {Object.keys(byPage).sort((a, b) => +a - +b).map(pg => (
              <div key={pg}>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Page {pg}</span>
                  <div className="flex-1 h-px bg-slate-200" />
                </div>
                <div className="space-y-1.5">
                  {byPage[pg].map(({ t, ti }) => {
                    const cand   = Object.values(f.cands).find(c => c.targetIdx === ti && !c.isManual) || null;
                    const status = cand?.status || 'undetected';
                    const isSel  = cand?.id === selId;
                    return (
                      <TargetCard
                        key={ti}
                        t={t}
                        cand={cand}
                        status={status}
                        isSel={isSel}
                        typeVariant={typeVariant}
                        onJump={() => cand && jumpTo(cand.id, cand.page)}
                        onSet={setCand}
                      />
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Manual boxes */}
            {manuals.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-[9px] font-bold text-rose-400 uppercase tracking-wider">Manual ({manuals.length})</span>
                  <div className="flex-1 h-px bg-rose-100" />
                </div>
                <div className="space-y-1.5">
                  {manuals.map(c => (
                    <ManualCard key={c.id} cand={c} isSel={c.id === selId}
                      onJump={() => jumpTo(c.id, c.page)} onSet={setCand} />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}

function TargetCard({ t, cand, status, isSel, typeVariant, onJump, onSet }) {
  const borderColor = {
    confirmed:  'border-emerald-300 bg-emerald-50/60',
    rejected:   'border-slate-200 bg-slate-50 opacity-50',
    pending:    'border-amber-300 bg-amber-50/40',
    undetected: 'border-slate-200 bg-white',
  }[status] || 'border-slate-200 bg-white';

  return (
    <div
      onClick={onJump}
      className={cn(
        'rounded-lg border px-3 py-2 transition-all',
        borderColor,
        isSel && 'ring-2 ring-blue-400 ring-offset-1',
        cand && 'cursor-pointer hover:shadow-sm'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono text-xs font-bold text-slate-800 break-all leading-tight">"{t.raw}"</span>
        <Badge variant={typeVariant[t.type] || 'other'} className="flex-shrink-0 mt-0.5">{t.type}</Badge>
      </div>

      {(t.para || t.line) && (
        <p className="text-[9px] text-slate-400 mt-1">
          {t.para && `Para ${t.para}`}{t.para && t.line && ' · '}{t.line && `Line ${t.line}`}
        </p>
      )}

      <div className="flex items-center justify-between mt-1.5">
        <StatusPill status={status} />
        {cand && status === 'pending' && (
          <div className="flex gap-1">
            <button
              onClick={e => { e.stopPropagation(); onSet(cand.id, 'confirmed'); }}
              className="w-6 h-6 rounded-md bg-emerald-100 hover:bg-emerald-200 text-emerald-700 flex items-center justify-center transition-colors"
              title="Confirm (C)"
            >
              <Check size={11} />
            </button>
            <button
              onClick={e => { e.stopPropagation(); onSet(cand.id, 'rejected'); }}
              className="w-6 h-6 rounded-md bg-red-100 hover:bg-red-200 text-red-600 flex items-center justify-center transition-colors"
              title="Reject (R)"
            >
              <X size={11} />
            </button>
          </div>
        )}
        {cand && (status === 'confirmed' || status === 'rejected') && (
          <button
            onClick={e => { e.stopPropagation(); onSet(cand.id, 'pending'); }}
            className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition-colors"
            title="Reset"
          >
            <RotateCcw size={10} />
          </button>
        )}
      </div>
    </div>
  );
}

function ManualCard({ cand, isSel, onJump, onSet }) {
  return (
    <div
      onClick={onJump}
      className={cn(
        'rounded-lg border border-rose-200 bg-rose-50/40 px-3 py-2 cursor-pointer transition-all hover:shadow-sm',
        isSel && 'ring-2 ring-blue-400 ring-offset-1',
        cand.status === 'confirmed' && 'opacity-60'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs text-slate-700 font-medium">{cand.text}</span>
        <Badge variant="manual" className="flex-shrink-0">manual</Badge>
      </div>
      <p className="text-[9px] text-slate-400 mt-0.5">Page {cand.page}</p>
      <div className="flex items-center justify-between mt-1.5">
        <StatusPill status={cand.status} />
        {cand.status === 'pending' && (
          <div className="flex gap-1">
            <button onClick={e => { e.stopPropagation(); onSet(cand.id, 'confirmed'); }} className="w-6 h-6 rounded-md bg-emerald-100 hover:bg-emerald-200 text-emerald-700 flex items-center justify-center"><Check size={11} /></button>
            <button onClick={e => { e.stopPropagation(); onSet(cand.id, 'rejected'); }}  className="w-6 h-6 rounded-md bg-red-100 hover:bg-red-200 text-red-600 flex items-center justify-center"><X size={11} /></button>
          </div>
        )}
        {(cand.status === 'confirmed' || cand.status === 'rejected') && (
          <button onClick={e => { e.stopPropagation(); onSet(cand.id, 'pending'); }} className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center"><RotateCcw size={10} /></button>
        )}
      </div>
    </div>
  );
}

function StatusPill({ status }) {
  const map = {
    pending:    <span className="flex items-center gap-1 text-[10px] font-medium text-amber-600"><span className="w-1.5 h-1.5 rounded-full bg-amber-400" />Pending</span>,
    confirmed:  <span className="flex items-center gap-1 text-[10px] font-medium text-emerald-600"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />Confirmed</span>,
    rejected:   <span className="flex items-center gap-1 text-[10px] font-medium text-slate-400"><span className="w-1.5 h-1.5 rounded-full bg-slate-300" />Rejected</span>,
    undetected: <span className="flex items-center gap-1 text-[10px] font-medium text-red-500"><span className="w-1.5 h-1.5 rounded-full bg-red-400" />Not found</span>,
  };
  return map[status] || null;
}
