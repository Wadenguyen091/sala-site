'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Asset } from './sections';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const utilitiesFadeBeat = 0.2;
const storyFadeBeat = 0.4;

const statistics = [
  ['20+', 'Tiện ích đẳng cấp', 'Đồng bộ'],
  ['>150ha', 'Lâm viên sinh thái', 'nguyên bản'],
  ['>50%', 'Diện tích cây xanh', 'mặt nước'],
  ['8km+', 'Đường ven sông', 'mặt nước'],
];

async function loadStaffCurve(source: string, signal: AbortSignal) {
  const response = await fetch(source, { signal });
  if (!response.ok) throw new Error('Không tải được khuông nhạc');
  const document = new DOMParser().parseFromString(
    await response.text(),
    'image/svg+xml',
  );
  const svg = document.querySelector('svg');
  const line = svg?.querySelector<SVGPathElement>('#Vector_3');
  if (!svg || !line) throw new Error('Khuông nhạc thiếu đường giữa');

  const { width, height } = svg.viewBox.baseVal;
  const length = line.getTotalLength();
  const points = Array.from({ length: 257 }, (_, index) => {
    const point = line.getPointAtLength((index / 256) * length);
    return { x: point.x / width, y: point.y / height };
  });

  return (x: number) => {
    const right = points.findIndex((point) => point.x >= x);
    if (right === -1) return points[points.length - 1].y;
    if (right === 0) return points[0].y;
    const before = points[right - 1];
    const after = points[right];
    return gsap.utils.interpolate(
      before.y,
      after.y,
      (x - before.x) / (after.x - before.x),
    );
  };
}

export function HomeStory({
  hero,
  intro,
  openingMap,
}: {
  hero: ReactNode;
  intro: ReactNode;
  openingMap: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  const ripples = useRef<HTMLDivElement>(null);
  const filmCovered = useRef(false);
  const updateFilmPlayback = useRef<() => void>(() => {});

  useEffect(() => {
    const film = video.current;
    const frame = picture.current;
    if (!film || !frame) return;
    const showFrame = () => {
      film.dataset.frameReady = 'true';
    };
    const hideFrame = () => {
      delete film.dataset.frameReady;
    };
    if (film.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) showFrame();
    else film.addEventListener('loadeddata', showFrame, { once: true });
    film.addEventListener('error', hideFrame);
    let inView = false;
    const syncPlayback = () => {
      if (inView && !document.hidden && !filmCovered.current) {
        if (film.paused) void film.play().catch(() => undefined);
      } else {
        film.pause();
      }
    };
    updateFilmPlayback.current = syncPlayback;
    const preload = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        film.preload = 'metadata';
        preload.disconnect();
      },
      { rootMargin: '720px 0px' },
    );
    preload.observe(frame);
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        syncPlayback();
      },
      { threshold: 0.05 },
    );
    observer.observe(frame);
    document.addEventListener('visibilitychange', syncPlayback);
    return () => {
      updateFilmPlayback.current = () => {};
      preload.disconnect();
      observer.disconnect();
      document.removeEventListener('visibilitychange', syncPlayback);
      film.removeEventListener('loadeddata', showFrame);
      film.removeEventListener('error', hideFrame);
    };
  }, []);

  useGSAP(
    () => {
      const viewport = rail.current;
      const strip = track.current;
      const film = picture.current;
      const flower = root.current?.querySelector('.home-map-marker');
      if (!viewport || !strip || !film || !flower) return;
      const media = gsap.matchMedia();

      media.add('(prefers-reduced-motion: no-preference)', () => {
        const about = root.current?.querySelector<HTMLElement>('.home-intro');
        if (!about) return;
        const arc = gsap.timeline({
          scrollTrigger: {
            trigger: about,
            start: 'top bottom',
            end: 'top top',
            scrub: true,
            invalidateOnRefresh: true,
          },
        });
        arc.fromTo(
          about,
          { '--about-arc': '0px' },
          {
            '--about-arc': () => `${Math.min(56, about.clientWidth * 0.039)}px`,
            duration: 0.52,
            ease: 'sine.out',
          },
        );
        arc.to(about, {
          '--about-arc': '0px',
          duration: 0.48,
          ease: 'sine.inOut',
        });
        const text = about.querySelector('.home-intro-text');
        const mapArt = viewport.querySelector('.home-intro-map-art');
        const outline = viewport.querySelector('.home-intro-outline');
        const markerArt = flower.querySelector('.home-map-marker-art');
        if (!text || !mapArt || !outline || !markerArt) return;
        const mapOpacity = Number(getComputedStyle(mapArt).opacity);
        gsap.fromTo(
          text,
          { '--intro-reveal': '0%' },
          {
            '--intro-reveal': '124%',
            ease: 'none',
            scrollTrigger: {
              trigger: text,
              start: 'top 68%',
              end: 'bottom 50%',
              scrub: true,
            },
          },
        );
        gsap.set([mapArt, outline, markerArt], { autoAlpha: 0 });
        gsap.set([mapArt, outline], { y: 12 });
        gsap.set(markerArt, { y: 8, scale: 0.94, force3D: false });
        const introduction = gsap.timeline({
          scrollTrigger: {
            trigger: text,
            start: 'bottom 65%',
            endTrigger: viewport,
            end: 'top 46%',
            scrub: true,
          },
        });
        introduction
          .to(
            mapArt,
            { autoAlpha: mapOpacity, y: 0, duration: 0.8, ease: 'sine.inOut' },
            0,
          )
          .to(
            outline,
            { autoAlpha: 1, y: 0, duration: 0.62, ease: 'sine.inOut' },
            0.15,
          )
          .to(
            markerArt,
            {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: 0.62,
              ease: 'sine.inOut',
            },
            0.38,
          );
      });

      media.add(
        '(min-width: 761px) and (prefers-reduced-motion: no-preference)',
        () => {
          const panel = film.parentElement;
          const rings = ripples.current;
          const openingMap = root.current?.querySelector('.home-opening-map');
          const stats = strip.querySelector<HTMLElement>('.home-rail-stats');
          const staff = stats?.querySelector<HTMLImageElement>('.home-staff');
          const heading = stats?.querySelector('h2');
          const circles = stats?.querySelectorAll<HTMLDivElement>('dl > div');
          if (
            !panel ||
            !rings ||
            !openingMap ||
            !stats ||
            !staff ||
            !heading ||
            !circles?.length
          )
            return;
          viewport.classList.add('home-rail-pinned');
          const coverBeat = 1;
          const headingBeat = 0.35;
          const circleBeat = 0.65;
          const circleEntry = () => (471 / 2251) * stats.clientWidth;
          const circleExit = () => {
            const last = circles[circles.length - 1];
            // Offset measurements round to whole pixels, so clear the last edge.
            return last.offsetLeft + last.offsetWidth + 2;
          };
          gsap.set(staff, { '--staff-reveal': '0%' });
          gsap.set(heading, { autoAlpha: 0 });
          gsap.set(circles, { autoAlpha: 0 });
          const loadingCurve = new AbortController();
          let staffHeightAt: ((x: number) => number) | undefined;
          const measureStaff = () => {
            const width = staff.clientWidth;
            return {
              width,
              height: staff.clientHeight,
              entry: circleEntry(),
              exit: circleExit(),
              centers: Array.from(circles, (circle) =>
                (circle.offsetLeft + circle.offsetWidth / 2) / width,
              ),
              bottomLimits: Array.from(circles, (circle) =>
                Math.max(0, viewport.clientHeight - circle.offsetTop - circle.offsetHeight),
              ),
            };
          };
          let geometry = measureStaff();
          let previousX: number | undefined;
          const positionCircles = () => {
            const ready = timeline.labels['statistics-ready'];
            if (ready === undefined) return;
            const time = timeline.time();
            const { width, height, entry, exit, centers, bottomLimits } = geometry;
            const x = time < ready
              ? entry * Math.min(1, (ready - time) / circleBeat)
              : -exit * Math.min(1, (time - ready) / (timeline.labels['circles-exited'] - ready));
            if (x === previousX) return;
            previousX = x;
            const heightAt = staffHeightAt;
            circles.forEach((circle, index) => {
              const rest = centers[index];
              const travel = heightAt && width && x
                ? (heightAt(rest) - heightAt(rest + x / width)) * height
                : 0;
              // Ease into the lower edge instead of clipping a circle at a trough.
              const limit = bottomLimits[index];
              const cushion = Math.min(32, limit);
              const distance = limit - travel;
              const y = cushion === 0 ? Math.min(0, travel) : distance < cushion
                ? limit - cushion * Math.exp(distance / cushion - 1)
                : travel;
              circle.style.translate = `${x}px ${y}px`;
            });
          };
          const refreshStaff = () => {
            geometry = measureStaff();
            previousX = undefined;
            positionCircles();
          };
          void loadStaffCurve(staff.src, loadingCurve.signal)
            .then((curve) => {
              if (loadingCurve.signal.aborted) return;
              staffHeightAt = curve;
              previousX = undefined;
              positionCircles();
            })
            .catch(() => undefined);

          const revealCenter = () => {
            const marker = flower.getBoundingClientRect();
            const frame = panel.getBoundingClientRect();
            return {
              x: marker.left + marker.width / 2 - frame.left,
              y: marker.top + marker.height / 2 - frame.top,
              width: frame.width,
              height: frame.height,
            };
          };
          const mask = (radius?: number) => {
            const { x, y, width, height } = revealCenter();
            const cornerRadius = Math.hypot(
              Math.max(x, width - x),
              Math.max(y, height - y),
            );
            return `circle(${radius ?? Math.ceil(cornerRadius)}px at ${x}px ${y}px)`;
          };

          const timeline = gsap.timeline({
            scrollTrigger: {
              id: 'home-story-rail',
              trigger: viewport,
              start: 'top top',
              end: () =>
                `+=${(3 + coverBeat + headingBeat + circleBeat + utilitiesFadeBeat + storyFadeBeat) * viewport.clientHeight + circleExit()}`,
              pin: true,
              scrub: true,
              invalidateOnRefresh: true,
            },
          });
          timeline.set(
            rings,
            {
              left: () => revealCenter().x,
              top: () => revealCenter().y,
              width: () => panel.clientHeight * 0.65,
              xPercent: -50,
              yPercent: -50,
              scale: 0,
              opacity: 0,
            },
            0,
          );
          timeline.to(
            rings,
            { scale: 1, duration: 0.42, ease: 'power1.in' },
            0,
          );
          timeline.to(
            rings,
            { opacity: 1, duration: 0.22, ease: 'sine.out' },
            0.04,
          );
          timeline.fromTo(
            film,
            { clipPath: () => mask(0) },
            {
              clipPath: () => mask(panel.clientHeight * 0.325),
              duration: 0.42,
              ease: 'power1.in',
            },
            0,
          );
          timeline.to(film, {
            clipPath: () => mask(),
            duration: 0.58,
            ease: 'power2.out',
          });
          timeline.to(
            rings,
            { scale: 1.55, opacity: 0, duration: 0.46, ease: 'sine.out' },
            0.42,
          );
          timeline.set(film, { clipPath: 'none' });
          timeline.set(openingMap, { visibility: 'hidden' });
          timeline.addLabel('utilities-cover', '+=1');
          timeline.fromTo(
            stats,
            { y: () => viewport.clientHeight },
            { y: 0, duration: coverBeat, ease: 'none' },
            'utilities-cover',
          );
          timeline.eventCallback('onUpdate', () => {
            positionCircles();
            const covered =
              timeline.time() >= timeline.labels['utilities-cover'] + coverBeat;
            const visible = timeline.time() > 0 && !covered;
            if (visible !== viewport.hasAttribute('data-film-visible')) {
              viewport.toggleAttribute('data-film-visible', visible);
            }
            if (covered === filmCovered.current) return;
            filmCovered.current = covered;
            updateFilmPlayback.current();
          });
          timeline.to(
            staff,
            {
              '--staff-reveal': () =>
                `${((viewport.clientWidth - staff.offsetLeft) / staff.clientWidth) * 100 + 12}%`,
              ease: 'sine.in',
              duration: coverBeat,
            },
            'utilities-cover',
          );
          timeline.to(heading, {
            autoAlpha: 1,
            duration: headingBeat,
            ease: 'none',
          });
          timeline.addLabel('statistics');
          timeline.to(
            circles,
            { autoAlpha: 1, duration: circleBeat * 0.24, ease: 'none' },
            'statistics',
          );
          timeline.addLabel('statistics-ready', `statistics+=${circleBeat}`);
          const exitBeat = circleExit() / viewport.clientHeight;
          timeline.addLabel('circles-exited', `statistics-ready+=${exitBeat}`);
          timeline.to(
            heading,
            { autoAlpha: 0, duration: utilitiesFadeBeat, ease: 'sine.inOut' },
            'circles-exited',
          );
          // Leave room for the title reveal and the next message on the same staff.
          timeline.set(heading, { autoAlpha: 0 }, `+=${storyFadeBeat + 1}`);
          ScrollTrigger.addEventListener('refresh', refreshStaff);
          positionCircles();
          return () => {
            loadingCurve.abort();
            ScrollTrigger.removeEventListener('refresh', refreshStaff);
            circles.forEach((circle) => circle.style.removeProperty('translate'));
            filmCovered.current = false;
            updateFilmPlayback.current();
            viewport.removeAttribute('data-film-visible');
            viewport.classList.remove('home-rail-pinned');
          };
        },
      );
      media.add('(prefers-reduced-motion: no-preference)', () => {
        root.current?.querySelectorAll('.home-story-slide').forEach((panel) => {
          const copy = panel.firstElementChild;
          if (!copy) return;
          const reveal = gsap.timeline({
            defaults: { ease: 'sine.inOut' },
            scrollTrigger: {
              trigger: panel,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
              invalidateOnRefresh: true,
            },
          });
          if (viewport.classList.contains('home-rail-pinned')) {
            // Cancel the panel's vertical travel while the staff is pinned.
            reveal.fromTo(
              copy,
              { y: () => -panel.clientHeight + 36 },
              { y: () => panel.clientHeight, duration: 2, ease: 'none' },
            );
            const fadeDuration = panel.id === 'story' ? storyFadeBeat : 0.5;
            reveal
              .fromTo(
                copy,
                { autoAlpha: 0 },
                { autoAlpha: 1, duration: fadeDuration },
                1 - fadeDuration,
              )
              .to(copy, { autoAlpha: 0, duration: 0.5 }, 1);
          } else {
            reveal
              .fromTo(copy, { autoAlpha: 0, y: 64 }, { autoAlpha: 1, y: 0, duration: 1 })
              .to(copy, { autoAlpha: 0, y: 64, duration: 1 });
          }
        });
      });
      return () => media.revert();
    },
    { scope: root },
  );

  return (
    <div ref={root} className="home-story-transition">
      <div className="home-hero-about">
        {hero}
        {intro}
      </div>
      <div ref={rail} className="home-rail" data-node-id="36065:37582">
        <div className="home-opening-map">{openingMap}</div>
        <div ref={track} className="home-rail-track">
          <section
            id="film"
            className="home-rail-video"
            aria-label="Video giới thiệu"
          >
            <div ref={ripples} className="home-tvc-ripples" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </div>
            <div ref={picture} className="home-tvc-picture">
              <Asset
                name="dev/tvc-poster.webp"
                className="home-tvc-poster"
                eager
              />
              <video
                ref={video}
                muted
                loop
                playsInline
                preload="none"
                aria-label="Video giới thiệu Sala"
              >
                <source src="/assets/sala-tvc-web.mp4" type="video/mp4" />
                <source src="/assets/sala-tvc.mp4" type="video/mp4" />
              </video>
            </div>
          </section>
          <section
            id="values"
            className="home-rail-stats"
            data-node-id="31429:19993"
          >
            <Asset name="dev/stats-staff.svg" className="home-staff" eager />
            <h2 data-node-id="36234:31579">
              Tiện ích đẳng cấp
              <br />
              Đồng bộ
            </h2>
            <dl>
              {statistics.map(([value, label, detail]) => (
                <div key={value}>
                  <dt>
                    {label}
                    <br />
                    {detail}
                  </dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
      <section id="story" className="home-story-slide" data-node-id="31429:22117">
        <h2>
          Những lớp giá trị
          <br />
          làm nên <br className="home-story-mobile-break" />
          bản giao hưởng
        </h2>
      </section>
      <section
        id="story-description"
        className="home-story-slide home-story-description"
        data-node-id="36170:34578"
      >
        <p>
          Tại Sala, các giá trị không tồn tại riêng lẻ.
          <br />
          Thiên nhiên, không gian, con người hòa quyện làm nên nhịp sống tinh
          hoa.
        </p>
      </section>
    </div>
  );
}
