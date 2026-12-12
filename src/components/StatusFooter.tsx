import React from 'react';

export const StatusFooter: React.FC = () => {
  return (
    <footer className="h-9 shrink-0 border-t border-[#27272A] bg-[#09090B] px-4 flex items-center justify-between text-[11px]">
      <div className="flex items-center gap-2">
        <span className="font-mono font-medium tracking-wider text-[#10B981]">OPERATIONAL</span>
        <span className="text-[#3F3F46]" aria-hidden="true">
          ·
        </span>
        <span className="text-[#71717A]">Kestrel AIOps Triage Engine</span>
      </div>
      <div className="text-[#A1A1AA]">Built by Nayan Thakkar</div>
    </footer>
  );
};
