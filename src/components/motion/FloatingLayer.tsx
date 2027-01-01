import { useEffect, useRef, type PropsWithChildren } from 'react';

export function FloatingLayer({ children }: PropsWithChildren) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current!;
    let visible = false;
    function update() {
      node.style.animationPlayState = visible && !document.hidden ? 'running' : 'paused';
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(node);
    document.addEventListener('visibilitychange', update);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return <div aria-hidden ref={ref} className="lum-float">{children}</div>;
}
