import { useEffect, useState } from 'react';

export function PageUtilities() {
  const [progress, setProgress] = useState(0);
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0);
      setShowTop(scrollTop > 220);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToTop = () => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <>
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: 3,
          zIndex: 90,
          pointerEvents: 'none',
          background: 'transparent',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${progress}%`,
            background: 'var(--color-signal)',
            transition: 'width 80ms linear',
          }}
        />
      </div>

      {showTop && (
        <button
          type="button"
          className="btn btn-primary no-print"
          aria-label="Back to top"
          onClick={scrollToTop}
          style={{
            position: 'fixed',
            bottom: 72,
            right: 16,
            zIndex: 55,
            padding: '8px 12px',
            fontSize: 11,
          }}
        >
          &uarr; Top
        </button>
      )}
    </>
  );
}
