import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="py-10 px-6 text-center flex flex-col items-center justify-center">
      {icon && (
        <div className="w-11 h-11 rounded-xl bg-[#F4F5F6] border border-[#E5E7EB] text-[#202124] flex items-center justify-center mb-3">
          {icon}
        </div>
      )}
      <h3 className="text-sm font-bold text-[#202124]">{title}</h3>
      <p className="text-xs text-[#5F6368] mt-1 max-w-sm leading-relaxed">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
