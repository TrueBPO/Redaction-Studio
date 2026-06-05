import { useState } from 'react';
import { useApp } from '../store';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from './ui/dialog';
import { Button } from './ui/button';
import { AlertTriangle, FolderOpen, CheckCircle2 } from 'lucide-react';
import { cn } from '../lib/utils';

export default function ConfirmModal({ open, onClose }) {
  const { state, applyRedact } = useApp();
  const [checked, setChecked] = useState(false);

  if (!open) return null;

  const nConf = state.files.reduce((n, f) =>
    n + Object.values(f.cands).filter(c => c.status === 'confirmed').length, 0);

  const handleApply = () => { setChecked(false); applyRedact(); };

  return (
    <Dialog open={open} onClose={onClose}>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-center gap-2.5 mb-1">
            <div className="w-9 h-9 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
              <AlertTriangle size={18} className="text-red-600" />
            </div>
            <DialogTitle>Apply permanent redaction?</DialogTitle>
          </div>
          <DialogDescription>
            <strong className="text-slate-700">{nConf} confirmed item{nConf !== 1 ? 's' : ''}</strong> will be permanently blacked out and cannot be undone. The original files remain unchanged — new redacted copies are saved to your output folder.
          </DialogDescription>
        </DialogHeader>

        {/* Output folder status */}
        <div className={cn(
          'flex items-start gap-2 rounded-lg px-3 py-2.5 text-xs border',
          state.outputDir
            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
            : 'bg-amber-50 border-amber-200 text-amber-700'
        )}>
          {state.outputDir
            ? <><CheckCircle2 size={13} className="flex-shrink-0 mt-0.5" /><span><strong>Output folder:</strong> {state.outputDir}</span></>
            : <><FolderOpen size={13} className="flex-shrink-0 mt-0.5" /><span>No output folder selected — you'll be prompted to choose one.</span></>}
        </div>

        {/* Confirmation checkbox */}
        <label className="flex items-start gap-2.5 cursor-pointer mt-1">
          <div className="relative mt-0.5">
            <input
              type="checkbox"
              checked={checked}
              onChange={e => setChecked(e.target.checked)}
              className="sr-only"
            />
            <div className={cn(
              'w-4 h-4 rounded border-2 flex items-center justify-center transition-colors',
              checked ? 'bg-red-600 border-red-600' : 'border-slate-300 bg-white'
            )}>
              {checked && <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 fill-white"><path d="M2 6l3 3 5-5" stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>}
            </div>
          </div>
          <span className="text-xs text-slate-600 leading-relaxed">
            I have reviewed all items and confirm this redaction is correct and irreversible.
          </span>
        </label>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button variant="destructive" disabled={!checked} onClick={handleApply} className="gap-1.5">
            <AlertTriangle size={12} /> Apply Redaction
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
