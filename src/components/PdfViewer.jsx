import { useEffect, useRef, useCallback } from 'react';
import { useApp } from '../store';
import { cn } from '../lib/utils';
import { FileText } from 'lucide-react';

const pdfjsLib = window.pdfjsLib;

export default function PdfViewer() {
  const { state, dispatch, pdfDocs, showToast } = useApp();
  const { fi, files, page, scale, selId, drawMode } = state;

  const canvasRef  = useRef(null);
  const wrapRef    = useRef(null);
  const renderTask = useRef(null);

  const f   = files[fi];
  const doc = pdfDocs.current[fi];

  // ── Render page ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!doc || !f) return;
    let cancelled = false;
    if (renderTask.current) { renderTask.current.cancel(); renderTask.current = null; }

    doc.getPage(page).then(pg => {
      if (cancelled) return;
      const vp = pg.getViewport({ scale });
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width  = vp.width;
      canvas.height = vp.height;
      if (wrapRef.current) {
        wrapRef.current.style.width  = vp.width  + 'px';
        wrapRef.current.style.height = vp.height + 'px';
      }
      const task = pg.render({ canvasContext: canvas.getContext('2d'), viewport: vp });
      renderTask.current = task;
      task.promise.then(() => { renderTask.current = null; }).catch(() => {});
    });

    return () => { cancelled = true; };
  }, [doc, fi, page, scale]);  // eslint-disable-line react-hooks/exhaustive-deps

  // ── Draw mode mouse handlers ───────────────────────────────────────────────
  const dragRef = useRef({ active: false, sx: 0, sy: 0, el: null });

  const onMouseDown = useCallback(e => {
    if (!drawMode || e.button !== 0) return;
    e.preventDefault();
    const br = wrapRef.current.getBoundingClientRect();
    const sx = e.clientX - br.left, sy = e.clientY - br.top;
    const el = document.createElement('div');
    el.style.cssText = `position:absolute;left:${sx}px;top:${sy}px;width:0;height:0;background:rgba(220,38,38,.2);border:2px solid #dc2626;border-radius:2px;pointer-events:none;z-index:20`;
    wrapRef.current.appendChild(el);
    dragRef.current = { active: true, sx, sy, el };
  }, [drawMode]);

  useEffect(() => {
    if (!drawMode) return;
    const onMove = e => {
      const d = dragRef.current;
      if (!d.active) return;
      const br = wrapRef.current.getBoundingClientRect();
      const cx = Math.max(0, Math.min(e.clientX - br.left, wrapRef.current.offsetWidth));
      const cy = Math.max(0, Math.min(e.clientY - br.top,  wrapRef.current.offsetHeight));
      d.el.style.left   = Math.min(d.sx, cx) + 'px';
      d.el.style.top    = Math.min(d.sy, cy) + 'px';
      d.el.style.width  = Math.abs(cx - d.sx) + 'px';
      d.el.style.height = Math.abs(cy - d.sy) + 'px';
    };
    const onUp = e => {
      const d = dragRef.current;
      if (!d.active) return;
      d.active = false;
      if (d.el) d.el.remove();
      const br = wrapRef.current.getBoundingClientRect();
      const cx = Math.max(0, Math.min(e.clientX - br.left, wrapRef.current.offsetWidth));
      const cy = Math.max(0, Math.min(e.clientY - br.top,  wrapRef.current.offsetHeight));
      const x = Math.min(d.sx, cx), y = Math.min(d.sy, cy);
      const w = Math.abs(cx - d.sx), h = Math.abs(cy - d.sy);
      if (w < 8 || h < 6) return;

      const num  = state.manCount + 1;
      const id   = `man_${fi}_${page}_${Date.now()}`;
      const cand = { id, page, x: x-2, y: y-2, w: w+4, h: h+4,
        text: `Manual #${num}`, matched: 'user-drawn',
        type: 'manual', status: 'pending', isManual: true, targetIdx: null };
      dispatch({ type: 'INC_MAN_COUNT' });
      dispatch({ type: 'SET_CAND', fi, id, cand });
      dispatch({ type: 'PUSH_HISTORY', entry: { type: 'add', fi, id } });
      showToast('Manual box added', 2000);
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup',   onUp);
    return () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup',   onUp);
    };
  }, [drawMode, fi, page, dispatch, showToast, state.manCount]);  // eslint-disable-line

  // ── Keyboard shortcuts ─────────────────────────────────────────────────────
  useEffect(() => {
    const onKey = e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if (e.ctrlKey && e.key === 'z') { e.preventDefault(); dispatch({ type: 'UNDO' }); return; }
      if (e.key === 'ArrowLeft')  { e.preventDefault(); if (f && page > 1) dispatch({ type: 'SET_PAGE', page: page - 1 }); return; }
      if (e.key === 'ArrowRight') { e.preventDefault(); if (f && page < f.pageCount) dispatch({ type: 'SET_PAGE', page: page + 1 }); return; }
      if (!selId || !f) return;
      const cand = f.cands[selId];
      if (!cand) return;
      if (e.key === 'c' || e.key === 'C') {
        dispatch({ type: 'PUSH_HISTORY', entry: { type: 'status', fi, id: selId, prev: cand.status } });
        dispatch({ type: 'SET_CAND_STATUS', fi, id: selId, status: 'confirmed' });
      } else if (e.key === 'r' || e.key === 'R') {
        dispatch({ type: 'PUSH_HISTORY', entry: { type: 'status', fi, id: selId, prev: cand.status } });
        dispatch({ type: 'SET_CAND_STATUS', fi, id: selId, status: 'rejected' });
      } else if (e.key === 'Delete' && cand.isManual) {
        dispatch({ type: 'PUSH_HISTORY', entry: { type: 'delete', fi, id: selId, cand } });
        dispatch({ type: 'DELETE_CAND', fi, id: selId });
        dispatch({ type: 'SET_SEL_ID', selId: null });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selId, fi, f, page, dispatch]);

  if (!f || !doc) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 bg-slate-700 text-slate-400">
        <FileText size={44} strokeWidth={1} />
        <p className="text-sm text-slate-300">Load Excel + PDF(s) to begin</p>
        <p className="text-[11px] text-slate-500">Click <strong className="text-slate-400">? Help</strong> in the top-right for instructions</p>
      </div>
    );
  }

  const pageCands = Object.values(f.cands).filter(c => c.page === page);

  return (
    <div
      className={cn(
        'flex-1 overflow-auto flex items-start justify-center p-4 bg-slate-700',
        drawMode && 'cursor-crosshair'
      )}
    >
      <div ref={wrapRef} className="pdf-wrap" onMouseDown={onMouseDown}>
        <canvas ref={canvasRef} />
        {pageCands.map(c => (
          <div
            key={c.id}
            className={cn(
              'hl',
              c.isManual ? 'manual' : 'auto',
              c.status,
              c.id === selId && 'selected'
            )}
            style={{ left: c.x, top: c.y, width: c.w, height: c.h }}
            title={`${c.text} [${c.status}]`}
            onClick={ev => { ev.stopPropagation(); dispatch({ type: 'SET_SEL_ID', selId: c.id }); }}
          />
        ))}
      </div>
    </div>
  );
}
