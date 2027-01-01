import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import { MotionConfig } from 'motion/react';
import type { SkyMode, ThemeId } from '../../types/lifeos';
import '../../styles/luminous.css';

export function resolveSky(mode: SkyMode, hour: number) {
  if (mode !== 'auto') return mode;
  if (hour < 5 || hour >= 19) return 'night';
  return hour < 10 ? 'sunrise' : hour < 16 ? 'daylight' : 'golden';
}

const Scope = createContext({ 'data-palette': 'plum' as ThemeId,
  'data-sky': resolveSky('night', 0), 'data-opaque': false });
export const useSurface = () => useContext(Scope);

type Props = PropsWithChildren<{ theme: ThemeId; skyMode: SkyMode; lowPower?: boolean }>;

export function ThemeScope({ theme, skyMode, lowPower = false, children }: Props) {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    if (skyMode !== 'auto') return;
    let timer: number;
    function refresh() {
      clearTimeout(timer);
      if (document.hidden) return;
      const now = new Date();
      setHour(now.getHours());
      timer = window.setTimeout(refresh, 3600000 - (now.getMinutes() * 60000 +
        now.getSeconds() * 1000 + now.getMilliseconds()));
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [skyMode]);
  const attrs = { 'data-palette': theme, 'data-sky': resolveSky(skyMode, hour), 'data-opaque': lowPower };
  return <Scope.Provider value={attrs}>
    <MotionConfig reducedMotion="user">
      <div className="lum" {...attrs}>{children}</div>
    </MotionConfig>
  </Scope.Provider>;
}
