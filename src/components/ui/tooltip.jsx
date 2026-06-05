import { useState } from 'react';
import { cn } from '../../lib/utils';

export function Tooltip({ content, children, side = 'bottom' }) {
  const [visible, setVisible] = useState(false);

  return (
    <div
      className="relative inline-flex"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
    >
      {children}
      {visible && content && (
        <div className={cn(
          'absolute z-50 px-2 py-1 text-[10px] bg-slate-900 text-white rounded shadow-lg whitespace-nowrap pointer-events-none',
          side === 'bottom' && 'top-full mt-1.5 left-1/2 -translate-x-1/2',
          side === 'top'    && 'bottom-full mb-1.5 left-1/2 -translate-x-1/2',
          side === 'right'  && 'left-full ml-1.5 top-1/2 -translate-y-1/2',
        )}>
          {content}
        </div>
      )}
    </div>
  );
}
