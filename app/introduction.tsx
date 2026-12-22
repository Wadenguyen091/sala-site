'use client';
import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { Asset } from './sections';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const paragraphs = [
  'Sala là hệ sinh thái sống tinh hoa tại trung tâm Thủ Thiêm, nơi không gian, dịch vụ và con người được phát triển đồng bộ, vận hành liền mạch và cùng hòa nhịp để tạo nên một trải nghiệm sống có chiều sâu và bản sắc riêng.',
  'Từ những lớp giá trị riêng biệt, Sala hòa quyện thành một tổng thể sống trọn vẹn.',
];

export function Introduction() {
  const root=useRef<HTMLElement>(null);
  useGSAP(()=>{
    const mm=gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)',()=>{
      gsap.from('.intro-title-word', {yPercent:110, rotation:3, autoAlpha:0, stagger:0.08, duration:1.2, ease:'power4.out', scrollTrigger:{trigger:root.current, start:'top 72%', toggleActions:'play none none reverse'}});
      gsap.fromTo('.intro-word', {opacity:0.18}, {opacity:1, stagger:0.08, ease:'none', scrollTrigger:{trigger:'.intro-copy',start:'top 80%',end:'bottom 48%',scrub:0.7}});
      gsap.from('.sala-flower', {rotation:-25, scale:0.85, autoAlpha:0, duration:1.4,ease:'power3.out',scrollTrigger:{trigger:root.current,start:'top 75%',toggleActions:'play none none reverse'}});
      gsap.fromTo('.intro-art',{yPercent:-5},{yPercent:5,ease:'none',scrollTrigger:{trigger:root.current,start:'top bottom',end:'bottom top',scrub:1}});
    },root);
    let live=true;
    void document.fonts.ready.then(()=>{if(live) ScrollTrigger.refresh();});
    return ()=>{live=false;mm.revert();};
  },{scope:root});
  return <section className="introduction" id="vision" ref={root}><Asset name="about-intro.png" className="intro-art"/><div className="intro-content"><Asset name="imgPatternSala4.png" className="sala-flower"/><h2 aria-label="Bản giao hưởng tinh hoa">{'Bản giao hưởng tinh hoa'.split(' ').map((word,i)=><span className="intro-title-mask" aria-hidden="true" key={i}><span className="intro-title-word">{word}</span>{' '}</span>)}</h2><div className="intro-copy">{paragraphs.map(text=><p key={text} aria-label={text}>{text.split(' ').map((word,i)=><span key={i} aria-hidden="true"><span className="intro-word">{word}</span>{' '}</span>)}</p>)}</div><a href="#film" aria-label="Khám phá câu chuyện Sala"><Asset name="img2.svg" className="scroll-icon"/></a></div></section>;
}
