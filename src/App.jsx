import { useReducer, useRef, useCallback, useEffect, useState } from 'react';
import { AppContext, reducer, initialState, norm } from './store';
import TopNav       from './components/TopNav';
import ActionBar    from './components/ActionBar';
import SetupDrawer  from './components/SetupDrawer';
import PdfViewer    from './components/PdfViewer';
import ReviewPanel  from './components/ReviewPanel';
import FooterBar    from './components/FooterBar';
import ConfirmModal from './components/ConfirmModal';
import HelpModal    from './components/HelpModal';
import { invoke, isTauri } from './utils/tauri';

const pdfjsLib = window.pdfjsLib;

export default function App() {
  const [state, dispatch]       = useReducer(reducer, initialState);
  const pdfDocs                 = useRef({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [helpOpen,    setHelpOpen]    = useState(false);
  const [setupOpen,   setSetupOpen]   = useState(true);   // collapsible setup drawer
  const [toast, setToast]       = useState(null);
  const toastTimer              = useRef(null);

  const showToast = useCallback((msg, dur = 2500) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), dur);
  }, []);

  // ── Python check ───────────────────────────────────────────────────────────
  const checkPython = useCallback(async () => {
    if (!isTauri) { dispatch({ type: 'SET_PYTHON', ready: false, version: 'Dev mode' }); return; }
    try   { dispatch({ type: 'SET_PYTHON', ready: true,  version: await invoke('ping_python') }); }
    catch { dispatch({ type: 'SET_PYTHON', ready: false, version: '' }); }
  }, []);

  useEffect(() => { checkPython(); const id = setInterval(checkPython, 30000); return () => clearInterval(id); }, [checkPython]);

  // ── Output folder ──────────────────────────────────────────────────────────
  const pickOutputFolder = useCallback(async () => {
    if (!isTauri) { showToast('Folder picker requires the desktop app'); return; }
    try {
      const dir = await invoke('pick_output_folder');
      dispatch({ type: 'SET_OUTPUT_DIR', dir });
      showToast('Output folder set', 2000);
    } catch (e) { if (String(e) !== 'No folder selected') showToast('Could not open folder picker'); }
  }, [showToast]);

  // ── Load PDF doc ───────────────────────────────────────────────────────────
  const loadPdfDoc = useCallback(async (fi) => {
    const file = state.files[fi];
    if (!file || pdfDocs.current[fi]) return;
    const doc = await pdfjsLib.getDocument({ data: file.buf.slice(0) }).promise;
    pdfDocs.current[fi] = doc;
    dispatch({ type: 'SET_PAGE_COUNT', fi, pageCount: doc.numPages });
  }, [state.files]);

  const prevFilesLen = useRef(0);
  useEffect(() => {
    const len = state.files.length;
    if (len > prevFilesLen.current && state.fi === -1 && len > 0)
      dispatch({ type: 'SELECT_FILE', fi: 0 });
    prevFilesLen.current = len;
  }, [state.files.length]); // eslint-disable-line

  useEffect(() => { if (state.fi >= 0) loadPdfDoc(state.fi); }, [state.fi]); // eslint-disable-line

  // ── Auto-detect (fixed: assigns each target its own occurrence) ────────────
  const runDetect = useCallback(async () => {
    const { fi, files, issueMap, scale } = state;
    const f = files[fi], doc = pdfDocs.current[fi];
    if (!f || !doc || !f.issueKey) return;
    const iss = issueMap[f.issueKey];
    if (!iss?.targets.length) return;

    dispatch({ type: 'SET_DETECTING', detecting: true });
    const targets  = iss.targets;
    const numPages = f.pageCount;
    // keep manual boxes, clear auto
    const newCands = Object.fromEntries(Object.entries(f.cands).filter(([, c]) => c.isManual));

    for (let pn = 1; pn <= numPages; pn++) {
      const pg = await doc.getPage(pn);
      const vp = pg.getViewport({ scale });
      const tc = await pg.getTextContent();
      const items = tc.items;

      // ── Step 1: collect all occurrences of every target word on this page ──
      const wordOccs = {}; // fw → [{item,idx,x,y,w,h}]
      items.forEach((item, idx) => {
        const txt = norm(item.str);
        const [,,,, ox, oy] = item.transform;
        const x  = ox * scale;
        const h2 = Math.max(Math.abs(item.height) * scale, 12);
        const y  = vp.height - oy * scale - h2;

        targets.forEach(t => {
          const fw = norm(t.firstWord);
          if (!txt.includes(fw)) return;
          if (!wordOccs[fw]) wordOccs[fw] = [];
          if (wordOccs[fw].some(o => o.idx === idx)) return; // dedupe

          let w = Math.max(item.width * scale, fw.length * 7);
          if (t.isSpan && t.lastWord) {
            const lw = norm(t.lastWord);
            for (let j = idx; j < Math.min(idx + 40, items.length); j++) {
              if (norm(items[j].str).includes(lw)) {
                w = Math.max(items[j].transform[4]*scale + Math.max(items[j].width*scale,0) - x, w);
                break;
              }
            }
          }
          wordOccs[fw].push({ item, idx, x, y, w, h: h2 });
        });
      });

      // ── Step 2: assign one occurrence per target (in order, per-page) ──────
      const wordAssignIdx = {};
      targets.forEach((t, ti) => {
        // Only scan a page if the target belongs there (or has no page hint)
        if (t.page != null && t.page !== pn) return;

        const fw  = norm(t.firstWord);
        const occ = (wordOccs[fw] || [])[(wordAssignIdx[fw] = (wordAssignIdx[fw] ?? 0))];
        wordAssignIdx[fw] = (wordAssignIdx[fw] ?? 0) + 1;
        if (!occ) return;

        const id = `auto_p${pn}_t${ti}`;
        if (!newCands[id]) {
          newCands[id] = {
            id, page: pn, x: occ.x-2, y: occ.y-2, w: occ.w+6, h: occ.h+4,
            text: t.raw, matched: occ.item.str.trim(),
            type: t.type, conf: 0.97, status: 'pending', isManual: false, targetIdx: ti,
          };
        }
      });

      dispatch({ type: 'SET_PROGRESS', progress: Math.round(pn / numPages * 100) });
    }

    dispatch({ type: 'SET_CANDS', fi, cands: newCands });
    dispatch({ type: 'SET_DETECTING', detecting: false });

    const found    = Object.values(newCands).filter(c => !c.isManual).length;
    const notFound = targets.filter((_, ti) =>
      !Object.values(newCands).some(c => c.targetIdx === ti && !c.isManual)).length;
    showToast(`Found ${found} match${found !== 1 ? 'es' : ''}${notFound ? ` — ⚠ ${notFound} not detected` : ''}`);
  }, [state, showToast]);

  // ── Apply Redaction ────────────────────────────────────────────────────────
  const applyRedact = useCallback(async () => {
    setConfirmOpen(false);
    dispatch({ type: 'SET_APPLYING', applying: true });
    showToast('Rendering redacted pages…', 10000);
    try {
      let outputDir = state.outputDir;
      if (!outputDir) {
        if (!isTauri) { showToast('Choose output folder first'); return; }
        outputDir = await invoke('pick_output_folder').catch(() => null);
        if (!outputDir) { showToast('No output folder selected'); return; }
        dispatch({ type: 'SET_OUTPUT_DIR', dir: outputDir });
      }

      const filesPayload = [];
      const totalPages = state.files.reduce((a, f) => a + (f.pageCount || 0), 0);
      let donePages = 0;

      for (const [fIdx, f] of state.files.entries()) {
        const conf = Object.values(f.cands).filter(c => c.status === 'confirmed');
        const doc  = pdfDocs.current[fIdx];
        if (!conf.length || !doc) continue;
        const iss = f.issueKey ? state.issueMap[f.issueKey] : null;
        const pagesPayload = [];

        for (let pn = 1; pn <= f.pageCount; pn++) {
          const pg = await doc.getPage(pn);
          const vp = pg.getViewport({ scale: 2.5 });
          const cv = document.createElement('canvas');
          cv.width = vp.width; cv.height = vp.height;
          const ctx = cv.getContext('2d');
          await pg.render({ canvasContext: ctx, viewport: vp }).promise;
          const ratio = 2.5 / state.scale;
          ctx.fillStyle = '#000';
          conf.filter(c => c.page === pn).forEach(c =>
            ctx.fillRect(c.x*ratio-4, c.y*ratio-4, c.w*ratio+8, c.h*ratio+8));

          const pageTargets = [];
          iss?.targets.forEach((t, ti) => {
            const cand = Object.values(f.cands).find(c => c.targetIdx===ti && !c.isManual && c.page===pn);
            if (cand || t.page===pn)
              pageTargets.push({ para:t.para||'', line:t.line||'', target:t.raw, type:t.type,
                matched:cand?.matched||'—', status:cand?.status||'not_found', isManual:false });
          });
          Object.values(f.cands).filter(c => c.isManual && c.page===pn).forEach(c =>
            pageTargets.push({ para:'', line:'', target:c.text, type:'manual', matched:'user-drawn', status:c.status, isManual:true }));

          pagesPayload.push({ page:pn, imageBase64:cv.toDataURL('image/png'), targets:pageTargets });
          donePages++;
          dispatch({ type: 'SET_PROGRESS', progress: Math.round(donePages/totalPages*100) });
        }
        filesPayload.push({ filename:f.name, issueDate:iss?.date||'', oclc:iss?.oclc||'', rowIdx:iss?.rowIdx||'', pages:pagesPayload });
      }

      if (!filesPayload.length) { showToast('No confirmed items to redact.'); return; }
      showToast('Saving PDF, JP2, Excel…', 12000);

      if (isTauri) {
        const raw = await invoke('save_outputs', { payloadJson: JSON.stringify({ files:filesPayload, jp2_spec:state.jp2Spec }), outputDir });
        const r   = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (r.status === 'ok') {
          showToast(`✅ Saved: ${r.counts.pdfs} PDF · ${r.counts.jp2s} JP2 · 1 Excel`, 7000);
          invoke('open_folder', { path: outputDir }).catch(() => {});
        } else {
          showToast('Python error: ' + (r.error || 'Unknown'), 6000);
        }
      } else {
        filesPayload.forEach(fd => fd.pages.forEach(pg =>
          Object.assign(document.createElement('a'), { href:pg.imageBase64,
            download: fd.filename.replace(/\.pdf$/i,'') + `_REDACTED_p${pg.page}.png` }).click()));
        showToast('Downloaded PNGs (desktop app for full output)', 6000);
      }
    } catch (err) { showToast('Error: ' + err.message, 6000); console.error(err); }
    finally { dispatch({ type: 'SET_APPLYING', applying: false }); }
  }, [state, showToast]);

  const ctx = {
    state, dispatch, pdfDocs, showToast,
    pickOutputFolder, loadPdfDoc, runDetect, applyRedact,
    setConfirmOpen, setHelpOpen, setupOpen, setSetupOpen,
  };

  return (
    <AppContext.Provider value={ctx}>
      <div className="flex flex-col h-screen overflow-hidden bg-slate-100">
        <TopNav />
        <ActionBar />
        {setupOpen && <SetupDrawer />}

        {/* Main content */}
        <div className="flex flex-1 overflow-hidden">
          <PdfViewer />
          <ReviewPanel />
        </div>

        <FooterBar onApply={() => setConfirmOpen(true)} />
      </div>

      <ConfirmModal open={confirmOpen} onClose={() => setConfirmOpen(false)} />
      <HelpModal    open={helpOpen}    onClose={() => setHelpOpen(false)} />

      {toast && (
        <div className="fixed bottom-10 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-2 rounded-full shadow-xl border border-slate-700 whitespace-nowrap animate-in fade-in slide-in-from-bottom-2">
          {toast}
        </div>
      )}
    </AppContext.Provider>
  );
}

export { useApp } from './store';
