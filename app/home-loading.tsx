import { useEffect, useState } from 'react';
import { Asset } from './sections';
import './home-loading.css';

const cloudLayers = ['far', 'middle', 'near'] as const;
const awayFromHeroKey = 'salaAwayFromHero';
const heroTopTolerance = 8;
type LoadingVariant = 'arrival' | 'return';

function getEntryVariant(): LoadingVariant | null {
  if (typeof window === 'undefined') return null;
  const { hash } = window.location;
  if (hash && hash !== '#home' && hash !== '#home-title') return 'return';
  if (
    window.scrollY > heroTopTolerance ||
    window.history.state?.[awayFromHeroKey] === true
  )
    return 'return';
  if (window.history.state?.[awayFromHeroKey] === false) return 'arrival';

  const navigation = performance.getEntriesByType('navigation')[0] as
    | PerformanceNavigationTiming
    | undefined;
  return navigation?.type === 'reload' || navigation?.type === 'back_forward'
    ? null
    : 'arrival';
}

export function HomeLoading({
  returningHome,
  heroRevealed,
}: {
  returningHome: boolean;
  heroRevealed: boolean;
}) {
  const [phase, setPhase] = useState(heroRevealed ? 'done' : 'loading');
  const [variant, setVariant] = useState(() =>
    returningHome ? 'return' : getEntryVariant(),
  );

  useEffect(() => {
    if (variant) return;
    let frame = 0;
    let settled = false;

    const finish = (mode: LoadingVariant) => {
      if (settled) return;
      settled = true;
      setVariant(mode);
    };
    const readRestoredPosition = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        frame = window.requestAnimationFrame(() => {
          finish(window.scrollY > heroTopTolerance ? 'return' : 'arrival');
        });
      });
    };
    // Older history entries may not record a position yet. Let the browser restore it first.
    if (document.readyState === 'complete') readRestoredPosition();
    else
      window.addEventListener('pageshow', readRestoredPosition, { once: true });
    const deadline = window.setTimeout(() => finish('return'), 900);
    return () => {
      window.removeEventListener('pageshow', readRestoredPosition);
      window.cancelAnimationFrame(frame);
      window.clearTimeout(deadline);
    };
  }, [variant]);

  useEffect(() => {
    if (!variant) return;
    const rememberPosition = () => {
      const state = window.history.state;
      const awayFromHero = window.scrollY > heroTopTolerance;
      if (state?.[awayFromHeroKey] !== awayFromHero) {
        window.history.replaceState(
          { ...state, [awayFromHeroKey]: awayFromHero },
          '',
        );
      }
    };
    window.addEventListener('scroll', rememberPosition, { passive: true });
    window.addEventListener('pagehide', rememberPosition);
    return () => {
      window.removeEventListener('scroll', rememberPosition);
      window.removeEventListener('pagehide', rememberPosition);
    };
  }, [variant]);

  useEffect(() => {
    if (!variant || phase !== 'loading') return;
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (variant === 'return') {
      const hold = window.setTimeout(
        () => setPhase('revealing'),
        reducedMotion ? 0 : 1050,
      );
      return () => window.clearTimeout(hold);
    }
    // The embedded preview is available even if the full-size image is delayed.
    const hero = document.querySelector<HTMLImageElement>(
      '.home-hero > .home-cover',
    );
    let ready = false;
    let held = reducedMotion;
    let stopped = false;
    const reveal = () => {
      if (!stopped) setPhase('revealing');
    };
    const hold = window.setTimeout(
      () => {
        held = true;
        if (ready) reveal();
      },
      reducedMotion ? 0 : Math.max(0, 850 - performance.now()),
    );
    const deadline = window.setTimeout(reveal, 3200);

    Promise.resolve(hero?.decode())
      .catch(() => undefined)
      .then(() => {
        ready = true;
        if (held) reveal();
      });

    return () => {
      stopped = true;
      window.clearTimeout(hold);
      window.clearTimeout(deadline);
    };
  }, [phase, variant]);

  if (phase === 'done') return null;

  return (
    <div
      className="home-loading"
      data-phase={phase}
      data-variant={variant ?? 'return'}
      data-pending={variant === null || undefined}
      role="status"
      aria-label="Đang tải trang Sala"
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setPhase('done');
      }}
    >
      <div className="home-loading-progress" aria-hidden="true">
        <span />
      </div>
      <div className="home-loading-curtain">
        {variant === 'arrival' &&
          cloudLayers.map((layer) => (
            <div
              className={`home-loading-cloud home-loading-cloud-${layer}`}
              key={layer}
            >
              <div className="home-loading-cloud-track">
                {[0, 1, 2, 3].map((tile) => (
                  <Asset
                    key={tile}
                    name={`dev/loading-cloud-${layer}.webp`}
                    eager
                  />
                ))}
              </div>
            </div>
          ))}
        <div className="home-loading-sheet" />
        <Asset
          name="dev/loading-flower.png"
          className="home-loading-flower"
          eager
        />
      </div>
    </div>
  );
}
