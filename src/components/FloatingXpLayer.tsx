import React from 'react';
import { useLifeOS } from '../store/LifeOSContext';

export const FloatingXpLayer: React.FC = () => {
  const { floatingXps } = useLifeOS();

  if (floatingXps.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[120] overflow-hidden"
    >
      {floatingXps.map((item) => (
        <div
          key={item.id}
          style={{ left: item.x, top: item.y }}
          className="xp-float-pill fixed px-2.5 py-1 rounded-full bg-[#22C55E] text-[#05120A] font-mono text-xs font-bold shadow-[0_6px_22px_var(--theme-glow)] whitespace-nowrap"
        >
          {item.label}
        </div>
      ))}
    </div>
  );
};
