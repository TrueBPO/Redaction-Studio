import { cn } from '../../lib/utils';

export function Dialog({ open, onClose, children }) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={e => e.target === e.currentTarget && onClose?.()}
    >
      {children}
    </div>
  );
}

export function DialogContent({ className, children }) {
  return (
    <div className={cn(
      'relative bg-white rounded-xl shadow-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto animate-in fade-in-0 zoom-in-95',
      className
    )}>
      {children}
    </div>
  );
}

export function DialogHeader({ children }) {
  return <div className="mb-4">{children}</div>;
}

export function DialogTitle({ children }) {
  return <h2 className="text-base font-semibold text-slate-900">{children}</h2>;
}

export function DialogDescription({ children }) {
  return <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">{children}</p>;
}

export function DialogFooter({ children }) {
  return <div className="mt-5 flex justify-end gap-2">{children}</div>;
}
