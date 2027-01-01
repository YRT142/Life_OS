import { forwardRef } from 'react';
import { motion, useReducedMotion, type HTMLMotionProps } from 'motion/react';

export const TactileButton = forwardRef<HTMLButtonElement, HTMLMotionProps<'button'> & {
  haptic?: boolean;
}>(function TactileButton({ haptic, onClick, className = '', disabled, ...props }, ref) {
  const reduced = useReducedMotion();
  return <motion.button ref={ref} type="button" {...props} disabled={disabled}
    className={'lum-button ' + className}
    whileTap={disabled || reduced ? undefined : { scale: 0.97 }}
    whileHover={disabled || reduced ? undefined : { y: -3 }}
    transition={{ type: 'spring', stiffness: 470, damping: 32, mass: 0.7 }}
    onClick={event => {
      onClick?.(event);
      if (haptic && event.isTrusted && !event.defaultPrevented) navigator.vibrate?.(10);
    }} />;
});
