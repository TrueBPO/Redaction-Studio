import { useRef, useCallback } from 'react';
import { useApp } from '../store';
import { parseExcel } from '../utils/excelParser';
import { parseJP2Spec } from '../utils/jp2Parser';
import { cn } from '../lib/utils';
import { FileSpreadsheet, FileText, Image, FolderOpen, Check, ChevronDown } from 'lucide-react';

function SetupStep({ n, icon, label, done, children }) {
  return (
    <div className="flex-1 min-w-0">
      <div className={cn(
        'flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider mb-1.5',
        done ? 'text-emerald-600' : 'text-slate-400'
      )}>
        <span className={cn(
          'w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold flex-shrink-0',
          done ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'
        )}>
          {done ? <Check size={8} /> : n}
        </span>
        {icon}
        {label}
      </div>
      {children}
    </div>
  );
}

export default function SetupDrawer() {
  const { state, dispatch, showToast, pickOutputFolder } = useApp();
  const { issueMap, issueList, files, jp2Spec, outputDir, currentFolderKey } = state;

  const xlInput  = useRef(null);
  const pdfInput = useRef(null);
  const jp2Input = useRef(null);

  const handleExcel = useCallback(e => {
    const file = e.target.files[0]; if (!file) return;
    const r = new FileReader();
    r.onload = ev => {
      try {
        const { issueMap, issueList } = parseExcel(ev.target.result);
        dispatch({ type: 'LOAD_EXCEL', issueMap, issueList });
        showToast(`Excel loaded — ${issueList.length} issues`);
      } catch (err) { showToast('Error: ' + err.message, 5000); }
    };
    r.readAsArrayBuffer(file);
    e.target.value = '';
  }, [dispatch, showToast]);

  const handlePdfs = useCallback(async e => {
    const fileList = Array.from(e.target.files);
    if (!fileList.length) return;
    for (const file of fileList) {
      await new Promise(res => {
        const r = new FileReader();
        r.onload = ev => { dispatch({ type: 'ADD_FILE', file: { name: file.name, buf: ev.target.result, pageCount: 0 } }); res(); };
        r.readAsArrayBuffer(file);
      });
    }
    showToast(`${fileList.length} PDF${fileList.length > 1 ? 's' : ''} loaded`);
    e.target.value = '';
  }, [dispatch, showToast]);

  const handleJp2 = useCallback(e => {
    const file = e.target.files[0]; if (!file) return;
    const r = new FileReader();
    r.onload = ev => {
      try {
        const buf = ev.target.result;
        const spec = parseJP2Spec(new Uint8Array(buf), new DataView(buf), file.name, buf.byteLength);
        dispatch({ type: 'SET_JP2_SPEC', spec });
        showToast(`JP2: ${spec.mode} · ${spec.dpi[0]} DPI · ${spec.compression_ratio.toFixed(1)}:1`, 3000);
      } catch (err) { showToast('JP2 error: ' + err.message, 4000); }
    };
    r.readAsArrayBuffer(file);
    e.target.value = '';
  }, [dispatch, showToast]);

  const onFolderInput = useCallback(val => {
    val = val.trim();
    let key = null;
    if (/^\d{10}$/.test(val)) key = val.slice(0, 8);
    else if (/^\d{8}$/.test(val)) key = val;
    if (key && issueMap[key]) dispatch({ type: 'SET_FOLDER_KEY', key });
    else if (!val) dispatch({ type: 'SET_FOLDER_KEY', key: null });
  }, [dispatch, issueMap]);

  const hasExcel = Object.keys(issueMap).length > 0;
  const matchedIss = currentFolderKey ? issueMap[currentFolderKey] : null;

  return (
    <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-start gap-4 flex-shrink-0 shadow-sm">

      {/* Step 1 — Excel */}
      <SetupStep n="1" icon={<FileSpreadsheet size={10} />} label="Excel" done={hasExcel}>
        <button onClick={() => xlInput.current.click()} className={cn(
          'flex items-center gap-2 w-full text-xs px-3 py-1.5 rounded-lg border transition-colors',
          hasExcel ? 'bg-emerald-50 border-emerald-200 text-emerald-700 font-medium'
                   : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600 border-dashed'
        )}>
          <FileSpreadsheet size={12} />
          {hasExcel ? `${issueList.length} issues` : 'Load Excel…'}
        </button>
        <input type="file" ref={xlInput} accept=".xlsx,.xls" onChange={handleExcel} className="hidden" />
      </SetupStep>

      {/* Step 2 — Issue */}
      <SetupStep n="2" icon={<span className="text-[8px]">#</span>} label="Issue" done={!!currentFolderKey}>
        <div className="flex gap-1.5">
          <input
            type="text"
            placeholder="1976033001"
            defaultValue={currentFolderKey ? currentFolderKey + '01' : ''}
            onChange={e => onFolderInput(e.target.value)}
            className="flex-1 min-w-0 h-7 px-2 text-xs border border-input rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-ring"
          />
          {issueList.length > 0 && (
            <div className="relative">
              <select
                onChange={e => { if (e.target.value) onFolderInput(e.target.value); }}
                defaultValue=""
                className="h-7 pl-2 pr-6 text-xs border border-input rounded-md bg-white appearance-none focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="">Pick…</option>
                {issueList.map(i => (
                  <option key={i.dateKey} value={i.dateKey + '01'}>{i.date}</option>
                ))}
              </select>
              <ChevronDown size={9} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
          )}
        </div>
        {matchedIss && (
          <p className="mt-1 text-[9px] text-emerald-600">✓ {matchedIss.date} · OCLC {matchedIss.oclc} · {matchedIss.targets.length} targets</p>
        )}
      </SetupStep>

      {/* Step 3 — PDFs */}
      <SetupStep n="3" icon={<FileText size={10} />} label="PDFs" done={files.length > 0}>
        <button onClick={() => pdfInput.current.click()} className={cn(
          'flex items-center gap-2 w-full text-xs px-3 py-1.5 rounded-lg border transition-colors',
          files.length > 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-700 font-medium'
                           : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600 border-dashed'
        )}>
          <FileText size={12} />
          {files.length > 0 ? `${files.length} file${files.length > 1 ? 's' : ''} — add more` : 'Load PDFs…'}
        </button>
        <input type="file" ref={pdfInput} accept=".pdf" multiple onChange={handlePdfs} className="hidden" />
      </SetupStep>

      {/* Step 4 — JP2 reference */}
      <SetupStep n="4" icon={<Image size={10} />} label="JP2 ref" done={!!jp2Spec}>
        <button onClick={() => jp2Input.current.click()} className={cn(
          'flex items-center gap-2 w-full text-xs px-3 py-1.5 rounded-lg border transition-colors',
          jp2Spec ? 'bg-emerald-50 border-emerald-200 text-emerald-700 font-medium'
                  : 'bg-slate-50 border-slate-200 text-slate-400 hover:border-slate-300 hover:text-slate-600 border-dashed'
        )}>
          <Image size={12} />
          {jp2Spec ? jp2Spec.source_file : 'Optional — load JP2'}
        </button>
        <input type="file" ref={jp2Input} accept=".jp2,.j2k" onChange={handleJp2} className="hidden" />
        {jp2Spec && <p className="mt-1 text-[9px] text-slate-400">{jp2Spec.mode} · {jp2Spec.dpi[0]} DPI · {jp2Spec.compression_ratio?.toFixed(1)}:1</p>}
        {!jp2Spec && <p className="mt-1 text-[9px] text-slate-400">Default: 400 DPI, Greyscale, 8:1</p>}
      </SetupStep>

      {/* Step 5 — Output */}
      <SetupStep n="5" icon={<FolderOpen size={10} />} label="Output" done={!!outputDir}>
        <button onClick={pickOutputFolder} className={cn(
          'flex items-center gap-2 w-full text-xs px-3 py-1.5 rounded-lg border transition-colors',
          outputDir ? 'bg-emerald-50 border-emerald-200 text-emerald-700 font-medium'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600 border-dashed'
        )}>
          <FolderOpen size={12} />
          {outputDir ? outputDir.split(/[/\\]/).pop() : 'Choose folder…'}
        </button>
        {outputDir && <p className="mt-1 text-[9px] text-slate-400 truncate" title={outputDir}>{outputDir}</p>}
      </SetupStep>
    </div>
  );
}
