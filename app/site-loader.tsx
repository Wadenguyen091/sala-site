'use client';
/* oxlint-disable next/no-img-element -- Exact local Figma exports are required for the branded loader. */

import { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

export function SiteLoader() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const loader = root.current;
    if (!loader) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.body.classList.add('is-loading');

    const ambient = gsap.timeline({ paused: true });
    ambient.fromTo('.hero-gl', { autoAlpha: 0 }, { autoAlpha: 1, duration: 2.2, ease: 'sine.out' }, 0);

    const progress = { value: 8 };
    const ring = loader.querySelector<HTMLElement>('.loader-progress');
    const setProgress = () => {
      ring?.style.setProperty('--loader-progress', `${progress.value}deg`);
    };
    setProgress();

    const progressTween = gsap.to(progress, {
      value: 300,
      duration: 1.8,
      ease: 'power2.out',
      onUpdate: setProgress,
    });
    const spin = gsap.to('.loader-orbit', { rotation: '+=360', duration: 2.8, ease: 'none', repeat: -1 });

    let finished = false;
    const reveal = () => {
      if (finished) return;
      finished = true;
      progressTween.kill();
      gsap.to(progress, {
        value: 360,
        duration: reduceMotion ? 0 : 0.38,
        ease: 'power2.inOut',
        onUpdate: setProgress,
        onComplete: () => {
          const timeline = gsap.timeline({
            onComplete: () => {
              spin.kill();
              loader.hidden = true;
              document.body.classList.remove('is-loading');
              window.dispatchEvent(new CustomEvent('sala:cloud-reveal'));
            },
          });
          timeline
            .to('.loader-mark', { scale: 0.9, autoAlpha: 0, duration: reduceMotion ? 0 : 0.36, ease: 'power2.in' })
            .to('.loader-orbit', { scale: 1.06, autoAlpha: 0, duration: reduceMotion ? 0 : 0.42, ease: 'power2.in' }, '<')
            .to(loader, { clipPath: 'inset(0 0 100% 0)', duration: reduceMotion ? 0 : 0.9, ease: 'power4.inOut' }, '-=0.02');
          if (!reduceMotion) ambient.play(0).timeScale(1.7);
        },
      });
    };

    const minimum = window.setTimeout(reveal, reduceMotion ? 50 : 1900);

    return () => {
      window.clearTimeout(minimum);
      document.body.classList.remove('is-loading');
      progressTween.kill();
      spin.kill();
      ambient.kill();
    };
  }, { dependencies: [] });

  return <div className="site-loader" ref={root} aria-label="Đang tải trang" aria-live="polite">
    <div className="loader-orbit" aria-hidden="true">
      <img className="loader-ring-base" src="/assets/loader-ring-a.svg" alt="" />
      <span className="loader-progress"><img src="/assets/loader-ring-b.svg" alt="" /></span>
      <img className="loader-dot" src="/assets/loader-dot.svg" alt="" />
    </div>
    <img className="loader-mark" src="/assets/loader-sala-mark-a.png" alt="SALA" />
  </div>;
}
