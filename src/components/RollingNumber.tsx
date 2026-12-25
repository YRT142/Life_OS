import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '../lib/utils';

interface RollingNumberProps {
  value: number | string;
  format?: (val: number) => string;
  className?: string;
}

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

/**
 * Mechanical odometer counter rendered in tabular monospace font.
 * Numeric characters roll smoothly inside an overflow-clipped 10-digit drum.
 */
export const RollingNumber: React.FC<RollingNumberProps> = ({
  value,
  format,
  className,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const formatted =
    typeof value === 'number'
      ? format
        ? format(value)
        : String(value)
      : String(value);

  if (prefersReducedMotion) {
    return (
      <span className={cn('font-mono tabular-nums inline-flex items-baseline', className)}>
        {formatted}
      </span>
    );
  }

  return (
    <span
      className={cn('font-mono tabular-nums inline-flex items-baseline leading-none', className)}
      aria-label={formatted}
    >
      {formatted.split('').map((ch, idx) => {
        const isDigit = ch >= '0' && ch <= '9';
        if (!isDigit) {
          return (
            <span key={`sep-${idx}-${ch}`} aria-hidden="true" className="inline-block">
              {ch}
            </span>
          );
        }
        const digit = Number(ch);
        return (
          <span
            key={`col-${idx}`}
            aria-hidden="true"
            className="relative inline-block overflow-hidden align-bottom h-[1.1em] w-[0.62em]"
          >
            <motion.span
              initial={false}
              animate={{ y: `${-digit * 10}%` }}
              transition={{ type: 'spring', stiffness: 320, damping: 28, mass: 0.7 }}
              className="flex flex-col will-change-transform"
              style={{ height: '1000%' }}
            >
              {DIGITS.map((d) => (
                <span
                  key={d}
                  className="flex items-center justify-center leading-none"
                  style={{ height: '10%' }}
                >
                  {d}
                </span>
              ))}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
};
