import React from 'react';

interface OverlayCardProps {
  title?: string;
  badge?: React.ReactNode;
  accentColor?: string;
  opacity?: number;
  className?: string;
  noPadding?: boolean;
  children: React.ReactNode;
}

export const OverlayCard: React.FC<OverlayCardProps> = ({
  title,
  badge,
  accentColor = '#00d4ff',
  opacity = 0.92,
  className = '',
  noPadding = false,
  children,
}) => {
  return (
    <div
      className={`w-full h-full flex flex-col rounded-xl border border-white/10 shadow-2xl overflow-hidden text-slate-100 ${className}`}
      style={{
        backgroundColor: `rgba(10, 13, 20, ${opacity})`,
        backdropFilter: 'blur(10px)',
      }}
    >
      {title && (
        <div className="flex items-center justify-between px-3 py-1.5 border-b border-white/10 bg-white/[0.03] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-1.5 h-3.5 rounded-full shrink-0"
              style={{ backgroundColor: accentColor }}
            />
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-200 truncate">
              {title}
            </span>
          </div>
          {badge && <div className="shrink-0 flex items-center gap-1.5">{badge}</div>}
        </div>
      )}
      <div className={`flex-1 min-h-0 ${noPadding ? '' : 'p-2.5'}`}>{children}</div>
    </div>
  );
};
