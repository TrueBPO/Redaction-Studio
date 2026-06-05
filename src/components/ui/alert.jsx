import { cn } from '../../lib/utils';

const variants = {
  success: 'bg-emerald-50 border-emerald-400 text-emerald-800',
  warning: 'bg-amber-50 border-amber-400 text-amber-800',
  error:   'bg-red-50 border-red-400 text-red-800',
  info:    'bg-blue-50 border-blue-400 text-blue-800',
};

export function Alert({ variant = 'info', className, children }) {
  return (
    <div className={cn(
      'flex items-start gap-2 border-l-4 px-3 py-2 text-xs leading-relaxed',
      variants[variant],
      className
    )}>
      {children}
    </div>
  );
}
