import React from 'react';
import { Globe } from 'lucide-react';
import { useBillingRegion } from '../../context/BillingRegionContext';
import { soundEffects } from '../../utils/soundEffects';
import { cn } from '../../lib/utils';

interface BillingRegionSwitcherProps {
  className?: string;
}

export const BillingRegionSwitcher: React.FC<BillingRegionSwitcherProps> = ({ className }) => {
  const { region, setRegion, inrDisplay, usdDisplay } = useBillingRegion();

  return (
    <div
      role="group"
      aria-label="Billing region currency"
      className={cn(
        'inline-flex items-center gap-1 p-1 rounded-xl bg-[#0A0C0B] border border-white/[0.1]',
        className
      )}
    >
      <span className="pl-2 pr-1 text-zinc-500 hidden sm:inline-flex" aria-hidden="true">
        <Globe className="w-3.5 h-3.5" />
      </span>
      <button
        type="button"
        onClick={() => {
          soundEffects.playSoftClick();
          setRegion('IN');
        }}
        className={cn(
          'px-3 py-1.5 rounded-lg text-xs font-mono transition-colors cursor-pointer whitespace-nowrap',
          region === 'IN'
            ? 'bg-[#22C55E] text-[#05120A] font-semibold'
            : 'text-zinc-400 hover:text-white'
        )}
      >
        India {inrDisplay}
      </button>
      <button
        type="button"
        onClick={() => {
          soundEffects.playSoftClick();
          setRegion('GLOBAL');
        }}
        className={cn(
          'px-3 py-1.5 rounded-lg text-xs font-mono transition-colors cursor-pointer whitespace-nowrap',
          region === 'GLOBAL'
            ? 'bg-[#22C55E] text-[#05120A] font-semibold'
            : 'text-zinc-400 hover:text-white'
        )}
      >
        Global {usdDisplay}
      </button>
    </div>
  );
};
