import React from 'react';
import { NAV_ITEMS } from './Header';
import { useLifeOS } from '../../store/LifeOSContext';
import { cn } from '../../lib/utils';

export const MobileNav: React.FC = () => {
  const { state, dispatch } = useLifeOS();

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 backdrop-blur-xl bg-[#090C12]/92 border-t border-white/[0.08] px-1.5 pt-1.5 pb-safe"
      aria-label="Mobile workspace navigation"
    >
      <div className="grid grid-cols-6 gap-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = state.activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => dispatch({ type: 'SET_VIEW', view: item.id })}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition-colors',
                active ? 'text-blue-400 bg-blue-500/12' : 'text-muted hover:text-white'
              )}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
