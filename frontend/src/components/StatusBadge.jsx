import React from 'react';

export default function StatusBadge({ status, size = 'sm' }) {
  const s = String(status || '').toLowerCase();
  
  let styles = 'bg-slate-100 text-slate-700 border-slate-200';
  let dotColor = 'bg-slate-400';

  if (s.includes('high') || s.includes('critical') || s.includes('danger') || s.includes('red')) {
    styles = 'bg-rose-50 text-rose-700 border-rose-200';
    dotColor = 'bg-rose-500';
  } else if (s.includes('medium') || s.includes('warning') || s.includes('yellow') || s.includes('amber')) {
    styles = 'bg-amber-50 text-amber-700 border-amber-200';
    dotColor = 'bg-amber-500';
  } else if (s.includes('low') || s.includes('healthy') || s.includes('green') || s.includes('success') || s.includes('active') || s.includes('delivered') || s.includes('approved')) {
    styles = 'bg-emerald-50 text-emerald-700 border-emerald-200';
    dotColor = 'bg-emerald-500';
  }

  const pad = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm';

  return (
    <span className={`inline-flex items-center space-x-1.5 font-medium rounded-full border ${pad} ${styles}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`}></span>
      <span className="capitalize">{status}</span>
    </span>
  );
}
