import { cn } from '../../lib/utils';

const variants = {
  default:   'bg-primary/10 text-primary border-primary/20',
  pending:   'bg-amber-50 text-amber-700 border-amber-200',
  confirmed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected:  'bg-slate-100 text-slate-500 border-slate-200',
  notfound:  'bg-red-50 text-red-600 border-red-200',
  manual:    'bg-rose-50 text-rose-600 border-rose-200',
  phone:     'bg-amber-50 text-amber-800 border-amber-200',
  name:      'bg-violet-50 text-violet-700 border-violet-200',
  address:   'bg-teal-50 text-teal-700 border-teal-200',
  other:     'bg-slate-50 text-slate-600 border-slate-200',
};

export function Badge({ variant = 'default', className, children }) {
  return (
    <span className={cn(
      'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium',
      variants[variant] || variants.default,
      className
    )}>
      {children}
    </span>
  );
}
