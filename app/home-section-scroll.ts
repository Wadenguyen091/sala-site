import { useEffect } from 'react';
import type { RefObject } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type Lenis from 'lenis';

export function useHomeSectionScroll(home: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const main = home.current;
    if (!main) return;

    const stepping = window.matchMedia(
      '(min-width: 761px) and (prefers-reduced-motion: no-preference)',
    );
    const sections = Array.from(
      main.querySelectorAll<HTMLElement>(
        ':scope > :is(.home-story-transition, section, footer), :scope > .home-story-transition > .home-story-slide',
      ),
    );
    const map = main.querySelector<HTMLIFrameElement>('.home-map-canvas');
    const mapSection = map?.closest('section');
    const registration = main.querySelector('#contact');
    const footer = main.querySelector('#footer-navigation');
    const nature = main.querySelector('#Values');
    const story = main.querySelector('#story');
    const intro = main.querySelector('#vision');
    const storyAnchors = ['#location', '#values', '#story', '#story-description'];
    let mapWindow: Window | null = null;
    const wheelPause = 150;
    let lenis: Lenis | null = null;
    let lenisRequest = 0;
    let gliding = false;
    let lastWheel = -Infinity;
    let locked = false;
    let glideOrigin = 0;
    let glideDirection = 0;
    let anchorFrame = 0;
    let pendingAnchorUntil = 0;
    const anchorLayout = new ResizeObserver(alignDelayedAnchor);

    function keepsNativeWheel(event: Event) {
      const target = event.target as Element | null;
      if (event instanceof WheelEvent && target?.nodeType === 1) {
        const list = target.closest('#news-list');
        if (list) {
          if (event.deltaY < 0) return list.scrollTop > 1;
          return list.scrollTop + list.clientHeight < list.scrollHeight - 1;
        }
      }
      return (
        target?.nodeType === 1 &&
        Boolean(
          target.closest(
            '.home-loading, .home-menu, .unavailable-notice, input, textarea, select, [contenteditable], [role="listbox"], .mm-panel__body, .mm-ptabs__dropdown, .mm-viewer',
          ),
        )
      );
    }

    function cancel() {
      if (lenis?.isScrolling === 'smooth') {
        lenis.stop();
        lenis.start();
      }
      gliding = false;
      locked = false;
      anchorLayout.disconnect();
      cancelAnimationFrame(anchorFrame);
      pendingAnchorUntil = 0;
    }

    function alignAnchor() {
      if (performance.now() > pendingAnchorUntil) {
        anchorLayout.disconnect();
        return;
      }
      cancelAnimationFrame(anchorFrame);
      anchorFrame = requestAnimationFrame(() => {
        const target = document.getElementById(location.hash.slice(1));
        if (!target || !main?.contains(target)) return;
        // Match the start of the section reached by the desktop glide.
        const padding =
          target.id === 'operator' ||
          target === mapSection ||
          target.classList.contains('home-story-slide') ||
          (stepping.matches &&
            (target.id === 'projects' ||
              target.id === 'news' ||
              target === registration ||
              target === nature ||
              target === footer))
            ? 0
            : scrollPadding();
        const rail = target.id === 'values' && stepping.matches
          ? ScrollTrigger.getById('home-story-rail')
          : undefined;
        const top = rail
          ? rail.labelToScroll('statistics-ready')
          : window.scrollY + target.getBoundingClientRect().top - padding;
        if (Math.abs(top - window.scrollY) > 2) {
          window.scrollTo({ top, behavior: 'instant' });
        }
      });
    }

    function scrollPadding() {
      return (
        Number.parseFloat(
          getComputedStyle(document.documentElement).scrollPaddingTop,
        ) || 0
      );
    }

    function openAnchor() {
      cancel();
      if (!location.hash) return;
      // The map and the pinned statistics depend on the final story height.
      const delayed = storyAnchors.includes(location.hash);
      pendingAnchorUntil = performance.now() + (delayed ? 12000 : 750);
      if (delayed && main) anchorLayout.observe(main);
      alignAnchor();
    }

    function alignDelayedAnchor() {
      if (storyAnchors.includes(location.hash)) alignAnchor();
    }

    function glide(from: number, to: number, viewportHeight: number, alongStaff = false) {
      if (!lenis) return;
      const screens = Math.abs(to - from) / viewportHeight;
      const duration = alongStaff
        ? Math.min(2.2, Math.max(0.7, 0.55 * screens))
        : Math.min(0.88, Math.max(0.52, 0.7 * Math.sqrt(screens)));
      glideOrigin = from;
      glideDirection = Math.sign(to - from);
      locked = true;
      gliding = true;
      lenis.scrollTo(to, {
        duration,
        easing: (progress) => progress * progress * (3 - 2 * progress),
        onComplete: () => {
          gliding = false;
        },
      });
    }

    function onWheel(event: WheelEvent) {
      if (pendingAnchorUntil) {
        anchorLayout.disconnect();
        pendingAnchorUntil = 0;
        cancelAnimationFrame(anchorFrame);
      }
      if (
        !lenis ||
        event.defaultPrevented ||
        !event.cancelable ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        document.fullscreenElement ||
        map?.parentElement?.matches(':modal') ||
        Math.abs(event.deltaX) >= Math.abs(event.deltaY) ||
        keepsNativeWheel(event)
      )
        return;

      const now = performance.now();
      const gap = now - lastWheel;
      lastWheel = now;
      const direction = Math.sign(event.deltaY);
      if (
        gliding &&
        direction !== glideDirection &&
        gap >= 90 &&
        Math.abs(event.deltaY) >= 8
      ) {
        event.preventDefault();
        const origin = glideOrigin;
        cancel();
        glide(window.scrollY, origin, window.innerHeight);
        return;
      }
      if (gliding || (locked && gap < wheelPause)) {
        event.preventDefault();
        return;
      }
      locked = false;

      const y = window.scrollY;
      const height = window.innerHeight;
      const delta =
        event.deltaY *
        (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1);
      if (story) {
        const rail = ScrollTrigger.getById('home-story-rail');
        const storyTop = story.getBoundingClientRect().top + y;
        if (rail && intro && direction > 0 && y < rail.start) {
          // Land on the introduction before the circular video reveal, even for a large wheel delta.
          const introTop = intro.getBoundingClientRect().top + y;
          const introStop = introTop + Math.min(64, height * 0.09);
          if (y < introStop - 2 && y + delta >= introStop) {
            event.preventDefault();
            glide(y, introStop, height);
            return;
          }
        }
        if (rail && y >= rail.start && y <= storyTop + 2) {
          const statistics = rail.labelToScroll('statistics-ready');
          if (direction < 0 && y > statistics + 2) {
            event.preventDefault();
            glide(y, statistics, height, true);
            return;
          }
          const queued = Math.max(y, lenis.targetScroll) + delta;
          if (
            direction > 0 &&
            y >= statistics - 2 &&
            y < storyTop - 2 &&
            queued >= rail.labelToScroll('circles-exited')
          ) {
            event.preventDefault();
            glide(y, storyTop, height, true);
            return;
          }
          // Include the scroll distance Lenis has already queued.
          if (direction > 0 && y < statistics - 2 && queued >= statistics) {
            event.preventDefault();
            glide(y, statistics, height, true);
            return;
          }
        }
      }
      const bounds = sections.map((section, index) => {
        const rect = section.getBoundingClientRect();
        const bottom = story && sections[index + 1] === story
          ? story.getBoundingClientRect().top
          : rect.bottom;
        return { top: rect.top + y, bottom: bottom + y };
      });
      const currentIndex = bounds.findLastIndex(
        ({ top }) => top <= y + scrollPadding() + 2,
      );
      const current = bounds[currentIndex];
      const adjacent = bounds[currentIndex + direction];
      if (!current || !adjacent) return;

      const targetY =
        direction > 0
          ? adjacent.top
          : Math.max(adjacent.top, adjacent.bottom - height);
      const isLong = current.bottom - current.top > height + 24;
      const enteringFooter =
        direction > 0 &&
        sections[currentIndex] === registration &&
        sections[currentIndex + 1] === footer &&
        current.bottom - y <= height + scrollPadding() + 2;
      if (
        isLong &&
        !enteringFooter &&
        (direction > 0 ? y + delta < adjacent.top : y + delta > current.top)
      )
        return;

      const maxScroll =
        document.documentElement.scrollHeight -
        document.documentElement.clientHeight;
      const destination = Math.max(0, Math.min(targetY, maxScroll));
      if (Math.abs(destination - y) < 2) return;

      event.preventDefault();
      glide(y, destination, height);
    }

    function bindMapWheel() {
      mapWindow?.removeEventListener('wheel', onWheel);
      mapWindow = map?.contentDocument?.defaultView ?? null;
      mapWindow?.addEventListener('wheel', onWheel, { passive: false });
    }

    async function syncLenis() {
      const request = ++lenisRequest;
      cancel();
      lenis?.destroy();
      lenis = null;
      if (!stepping.matches) return;
      const module = await import('lenis').catch(() => null);
      if (!module || request !== lenisRequest) return;
      lenis = new module.default({
        autoRaf: true,
        lerp: 0.16,
        virtualScroll: ({ event, deltaX, deltaY }) =>
          !event.defaultPrevented &&
          !(event instanceof WheelEvent && (event.metaKey || event.shiftKey)) &&
          !document.fullscreenElement &&
          Math.abs(deltaX) < Math.abs(deltaY) &&
          !keepsNativeWheel(event),
      });
      lenis.on('scroll', ScrollTrigger.update);
    }

    bindMapWheel();
    map?.addEventListener('load', bindMapWheel);
    map?.addEventListener('load', alignDelayedAnchor);
    document.fonts.addEventListener('loadingdone', alignDelayedAnchor);
    window.addEventListener('load', alignDelayedAnchor);
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('scrollend', alignDelayedAnchor);
    window.addEventListener('pointerdown', cancel);
    window.addEventListener('keydown', cancel);
    window.addEventListener('resize', cancel);
    window.addEventListener('hashchange', openAnchor);
    ScrollTrigger.addEventListener('refresh', alignAnchor);
    syncLenis();
    openAnchor();
    stepping.addEventListener('change', syncLenis);
    return () => {
      lenisRequest++;
      cancel();
      lenis?.destroy();
      mapWindow?.removeEventListener('wheel', onWheel);
      map?.removeEventListener('load', bindMapWheel);
      map?.removeEventListener('load', alignDelayedAnchor);
      document.fonts.removeEventListener('loadingdone', alignDelayedAnchor);
      window.removeEventListener('load', alignDelayedAnchor);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('scrollend', alignDelayedAnchor);
      window.removeEventListener('pointerdown', cancel);
      window.removeEventListener('keydown', cancel);
      window.removeEventListener('resize', cancel);
      window.removeEventListener('hashchange', openAnchor);
      ScrollTrigger.removeEventListener('refresh', alignAnchor);
      stepping.removeEventListener('change', syncLenis);
    };
  }, [home]);
}
