'use client';

import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { Asset } from './sections';
import { HeroAtmosphere } from './hero-atmosphere';

gsap.registerPlugin(ScrollTrigger, useGSAP);

export function Hero() {
  const root = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const element = video.current;
      if (!element) return;
      const syncVideo = () => {
        const duration = Number.isFinite(element.duration) ? element.duration : 0;
        if (!duration) return;
        ScrollTrigger.create({
          id: 'sala-hero-video',
          trigger: root.current,
          start: 'top top',
          end: 'bottom top',
          scrub: 0.35,
          onUpdate: self => {
            const nextTime = Math.min(duration - 0.04, Math.max(0, self.progress * duration));
            if (Math.abs(element.currentTime - nextTime) > 0.025) element.currentTime = nextTime;
          },
        });
        element.pause();
        ScrollTrigger.refresh();
      };
      if (element.readyState >= 1) syncVideo();
      else element.addEventListener('loadedmetadata', syncVideo, { once: true });
      return () => element.removeEventListener('loadedmetadata', syncVideo);
    });
    mm.add('(min-width: 761px) and (prefers-reduced-motion: no-preference)', () => {
      const timeline = gsap.timeline({
        scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: 0.9 },
      });
      timeline
        .to('.hero-image', { yPercent: 2.5, rotation: 1.7, scale: 1.1, transformOrigin: '50% 58%', ease: 'none' }, 0)
        .to('.hero-atmosphere', { yPercent: 9, rotation: -0.55, scale: 1.08, ease: 'none' }, 0)
        .to('.hero-bottom', { yPercent: -12, autoAlpha: 0.3, ease: 'none' }, 0);
    }, root);
    return () => mm.revert();
  }, { scope: root });

  return <section className="hero" id="home" aria-label="Khu đô thị Sala" ref={root}>
    <video ref={video} className="hero-image hero-video" muted playsInline preload="auto" poster="/assets/hero.png" aria-hidden="true">
      <source src="/assets/hero-scroll.mp4" type="video/mp4" />
    </video>
    <div className="hero-atmosphere" aria-hidden="true"><HeroAtmosphere/></div>
    <header className="site-header"><a href="#home" aria-label="Sala — Trang chủ"><Asset name="imgSalaId4C1.png" alt="SALA" className="header-logo" eager /></a><a href="#footer-navigation" className="menu-link">MENU <Asset name="imgFrame.svg" className="menu-icon" eager /></a></header>
    <div className="hero-bottom"><div><h1>KHU ĐÔ THỊ SALA</h1><p>Bản giao hưởng tinh hoa</p></div><a href="#vision" className="explore"><span><Asset name="imgPatternSala4.png" eager /></span>KHÁM PHÁ</a></div>
  </section>;
}

export function FloatingSocialRail(){return <div className="social-rail" aria-label="Liên hệ">{['imgSocialIcons.svg','imgSocialIcons1.svg','imgSocialIcons2.svg'].map((name,i)=><a href={i===1?'tel:+84911521515':'#contact'} className="social-circle" aria-label={['Kết nối Sala','Gọi Sala','Nhận thông tin'][i]} key={name}><Asset name={name} eager /></a>)}</div>;}
