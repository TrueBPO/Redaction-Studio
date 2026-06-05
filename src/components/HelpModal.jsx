import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import {
  FileSpreadsheet, Hash, FileText, Image, FolderOpen,
  Search, Table2, Pencil, CheckSquare, Keyboard
} from 'lucide-react';

const steps = [
  { icon: <FileSpreadsheet size={14} />, title: 'Load Excel',        body: 'Reads the Notes column and extracts quoted PII targets with their Pg/Para/Line references.' },
  { icon: <Hash size={14} />,            title: 'Enter folder name', body: 'Type e.g. 1976033001 or pick from the dropdown. This matches your PDFs to the right Excel row.' },
  { icon: <FileText size={14} />,        title: 'Load PDFs',         body: 'Load one or more PDFs. Filenames with a date (e.g. 19761215) are matched automatically.' },
  { icon: <Image size={14} />,           title: 'JP2 reference',     body: '(Optional) Load a reference JP2 to match its DPI, colorspace and compression for output files.' },
  { icon: <FolderOpen size={14} />,      title: 'Output folder',     body: 'Choose where your redacted PDF, JP2 images, and Excel report will be saved.' },
  { icon: <Search size={14} />,          title: 'Auto-detect',       body: 'Scans all pages for the exact Excel targets only. Yellow boxes appear on matches.' },
  { icon: <Table2 size={14} />,          title: 'Review the table',  body: 'Confirm or reject each detected item. Click a row to jump to it on the PDF.' },
  { icon: <Pencil size={14} />,          title: 'Draw manual box',   body: 'Click Draw box then drag on the PDF to mark something the scanner missed.' },
  { icon: <CheckSquare size={14} />,     title: 'Apply Redaction',   body: 'Confirm the redaction. Saves a new redacted PDF, JP2 per page, and a colour-coded Excel report.' },
];

const shortcuts = [
  { key: 'C',        desc: 'Confirm selected' },
  { key: 'R',        desc: 'Reject selected' },
  { key: 'Del',      desc: 'Delete manual box' },
  { key: 'Ctrl+Z',   desc: 'Undo' },
  { key: '← →',     desc: 'Previous/next page' },
];

export default function HelpModal({ open, onClose }) {
  if (!open) return null;
  return (
    <Dialog open={open} onClose={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>How to use Redaction Studio</DialogTitle>
        </DialogHeader>

        <div className="space-y-2">
          {steps.map(({ icon, title, body }, i) => (
            <div key={i} className="flex gap-3 group">
              <div className="flex-shrink-0 flex flex-col items-center gap-1">
                <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px] font-bold">{i + 1}</div>
                {i < steps.length - 1 && <div className="w-px flex-1 bg-slate-200" />}
              </div>
              <div className="pb-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 mb-0.5">
                  <span className="text-blue-500">{icon}</span>
                  {title}
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">{body}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Keyboard shortcuts */}
        <div className="mt-3 rounded-lg bg-slate-50 border border-slate-200 p-3">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
            <Keyboard size={11} /> Keyboard shortcuts
          </div>
          <div className="flex flex-wrap gap-2">
            {shortcuts.map(({ key, desc }) => (
              <div key={key} className="flex items-center gap-1.5">
                <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-300 text-[10px] font-mono font-semibold text-slate-600 shadow-sm">{key}</kbd>
                <span className="text-[10px] text-slate-500">{desc}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-3 rounded-lg bg-amber-50 border-l-4 border-amber-400 px-3 py-2 text-[11px] text-amber-800 leading-relaxed">
          <strong>Python required</strong> for saving PDF, JP2, and Excel output. Install Python 3.8+ and make sure it's on your PATH. Packages <code className="bg-amber-100 px-1 rounded">Pillow</code> and <code className="bg-amber-100 px-1 rounded">openpyxl</code> are installed automatically on first save.
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
