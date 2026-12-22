/* oxlint-disable jsx-a11y/media-has-caption -- User-supplied pitching video has no caption sidecar. */
'use client';

import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { background } from './sections';

gsap.registerPlugin(ScrollTrigger, useGSAP);

export function Film() {
  const root = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(
      {
        desktop: '(min-width: 761px)',
        reduceMotion: '(prefers-reduced-motion: reduce)',
      },
      (context) => {
        const { desktop, reduceMotion } = context.conditions as {
          desktop: boolean;
          reduceMotion: boolean;
        };
        if (!desktop || reduceMotion) return;

        gsap.set('.film-frame', { willChange: 'transform,clip-path' });
        gsap.set('.film-surround', { willChange: 'transform' });

        const timeline = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: root.current,
            start: 'top top',
            end: '+=90%',
            pin: true,
            scrub: 0.8,
            anticipatePin: 1,
          },
        });
        const playback = ScrollTrigger.create({trigger:root.current,start:'top bottom',end:'bottom top',onEnter:()=>void video.current?.play(),onEnterBack:()=>void video.current?.play(),onLeave:()=>video.current?.pause(),onLeaveBack:()=>video.current?.pause()});

        timeline
          .fromTo('.film-surround', { scale: 1.04 }, { scale: 1, duration: 1 }, 0)
          .fromTo(
            '.film-frame',
            {
              scale: 0.06,
              yPercent: 8,
              autoAlpha: 0,
              clipPath: 'inset(49% 49% 49% 49%)',
            },
            {
              scale: 1,
              yPercent: 0,
              autoAlpha: 1,
              clipPath: 'inset(0% 0% 0% 0%)',
              duration: 0.78,
              ease: 'power3.inOut',
            },
            0.16,
          );

        return () => {
          playback.kill();
          gsap.set(['.film-frame', '.film-surround'], { clearProps: 'willChange' });
        };
      },
      root,
    );

    return () => mm.revert();
  }, { scope: root });

  return <section id="film" className="film" aria-label="TVC giới thiệu Sala" ref={root}>
    <div className="film-surround" style={background('bg-tvc.png')} />
    <div className="film-frame">
      <video ref={video} autoPlay muted loop playsInline preload="auto" poster="/assets/imgNanoBanana2HighQuality011.png" aria-label="TVC Sala">
        <source src="/assets/sala-tvc.mp4" type="video/mp4" />
        Trình duyệt của bạn không hỗ trợ phát video.
      </video>
    </div>
  </section>;
}
