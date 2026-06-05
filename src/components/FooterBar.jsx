import { useApp } from '../store';
import { Button } from './ui/button';
import { Progress } from './ui/progress';
import { CheckSquare, Clock, CheckCircle2, MinusCircle, Pencil } from 'lucide-react';
import { cn } from '../lib/utils';

export default function FooterBar({ onApply }) {
  const { state } = useApp();
  const { files, detecting, applying, progress } = state;

  const allCands = files.flatMap(f => Object.values(f.cands));
  const pend = allCands.filter(c => c.status === 'pending').length;
  const conf = allCands.filter(c => c.status === 'confirmed').length;
  const rej  = allCands.filter(c => c.status === 'rejected').length;
  const man  = allCands.filter(c => c.isManual).length;

  const showProgress = detecting || applying;

  let statusMsg = '';
  if (detecting)     statusMsg = 'Scanning PDF for targets…';
  else if (applying) statusMsg = 'Saving output files…';
  else if (pend > 0) statusMsg = `${pend} item${pend !== 1 ? 's' : ''} pending review`;
  else if (conf > 0) statusMsg = 'All reviewed — ready to apply!';

  return (
    <footer className="flex-shrink-0">
      {showProgress && <Progress value={progress} className="rounded-none h-0.5" />}
      <div className="flex items-center h-9 px-4 gap-4 bg-slate-900 border-t border-slate-800">

        {/* Counts */}
        <div className="flex items-center gap-4 text-[10px]">
          <span className={cn('flex items-center gap-1.5', pend > 0 ? 'text-amber-400' : 'text-slate-600')}>
            <Clock size={10} /> {pend} pending
          </span>
          <span className={cn('flex items-center gap-1.5', conf > 0 ? 'text-emerald-400' : 'text-slate-600')}>
            <CheckCircle2 size={10} /> {conf} confirmed
          </span>
          <span className="flex items-center gap-1.5 text-slate-600">
            <MinusCircle size={10} /> {rej} rejected
          </span>
          <span className="flex items-center gap-1.5 text-slate-600">
            <Pencil size={10} /> {man} manual
          </span>
        </div>

        {statusMsg && (
          <span className="text-[10px] text-slate-400 ml-2">{statusMsg}</span>
        )}

        <div className="flex-1" />

        {/* Apply button in footer */}
        <Button
          variant={conf > 0 ? 'destructive' : 'secondary'}
          size="sm"
          disabled={conf === 0 || applying}
          onClick={onApply}
          className="gap-1.5"
        >
          <CheckSquare size={12} />
          {applying ? 'Saving…' : `Apply Redaction${conf > 0 ? ` (${conf})` : ''}`}
        </Button>
      </div>
    </footer>
  );
}
