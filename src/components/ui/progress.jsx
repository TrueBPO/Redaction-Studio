import { cn } from '../../lib/utils';

export function Progress({ value = 0, className }) {
  return (
    <div className={cn('h-1 w-full bg-slate-200 overflow-hidden', className)}>
      <div
        className="h-full bg-blue-500 transition-all duration-200 ease-out"
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}
