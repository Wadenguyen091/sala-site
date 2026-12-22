'use client';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger,SplitText,useGSAP);

export function SectionMotion(){
  useGSAP(()=>{
    const mm=gsap.matchMedia();
    mm.add('(min-width: 761px) and (prefers-reduced-motion: no-preference)',()=>{
      const entrance=(trigger:string,build:(timeline:gsap.core.Timeline)=>void,start='top 78%')=>{
        const timeline=gsap.timeline({defaults:{duration:1,ease:'power3.out'},scrollTrigger:{trigger,start,toggleActions:'play none none reverse'}});
        build(timeline);return timeline;
      };
      const lineReveal=(selector:string,trigger:string,start='top 80%')=>SplitText.create(selector,{type:'lines',mask:'lines',autoSplit:true,aria:'auto',onSplit:self=>gsap.from(self.lines,{yPercent:112,rotation:1.25,transformOrigin:'0 100%',duration:1.05,stagger:.085,ease:'power4.out',scrollTrigger:{trigger,start,toggleActions:'play none none reverse'}})});

      lineReveal('.values-heading h2','.values');
      lineReveal('.collection>h2','.collection');
      lineReveal('.projects .section-heading h2','.projects','top 84%');
      lineReveal('.operator-content h2','.operator');
      lineReveal('.news .section-heading h2','.news');
      lineReveal('.contact-panel h2','.contact','top 88%');

      entrance('.values',timeline=>timeline
        .from('.values-heading>p',{y:38,autoAlpha:0},.18)
        .from('.values-carousel',{y:80,autoAlpha:0,scale:.975,duration:1.2},.3)
        .from('.values .arrow-pair',{y:18,autoAlpha:0,duration:.7},.7));

      entrance('.location',timeline=>timeline
        .from('.location .section-heading h2',{y:64,autoAlpha:0,duration:1.1})
        .from('.master-tabs',{y:28,autoAlpha:0,duration:.8},.18)
        .from('.location [role="tabpanel"]:not([hidden]) .map',{clipPath:'inset(8% 8% 8% 8%)',scale:1.045,autoAlpha:0,duration:1.3,ease:'power3.inOut'},.28)
        .from('.location-copy',{y:36,autoAlpha:0,duration:.9},.66));

      entrance('.collection',timeline=>timeline
        .from('.collection-intro>*',{y:34,autoAlpha:0,stagger:.1,duration:.85},.2)
        .from('.category-card',{y:75,autoAlpha:0,scale:.97,stagger:.12,duration:1.05},.38), 'top 80%');

      entrance('.projects',timeline=>timeline
        .from('.filter-pills',{y:24,autoAlpha:0,duration:.75},.14), 'top 82%');

      entrance('.operator',timeline=>timeline
        .from('.operator-image',{clipPath:'inset(0 100% 0 0)',scale:1.04,duration:1.35,ease:'power3.inOut'})
        .from('.operator-content p',{y:34,autoAlpha:0,stagger:.12,duration:.9},.42)
        .from('.operator-content .arrow-pair',{x:26,autoAlpha:0,duration:.75},.72));

      entrance('.news',timeline=>timeline
        .from('.news .section-heading>.pill',{y:42,autoAlpha:0,duration:.9})
        .from('.news-card',{y:68,autoAlpha:0,stagger:.13,duration:1.05},.24)
        .from('.news-card img',{scale:1.075,stagger:.13,duration:1.25,ease:'power2.out'},.24));

      gsap.fromTo('.marina img',{scale:1.075},{scale:1,ease:'none',scrollTrigger:{trigger:'.contact-story',start:'top bottom',end:'bottom bottom',scrub:.8}});
      entrance('.contact',timeline=>timeline
        .from('.contact-panel',{clipPath:'inset(0 0 0 100%)',duration:1.15,ease:'power3.inOut'})
        .from('.contact-form>*',{y:28,autoAlpha:0,stagger:.1,duration:.75},.56),'top 88%');

      entrance('.footer',timeline=>timeline
        .from('.footer-main>*',{y:42,autoAlpha:0,stagger:.1,duration:.85})
        .from('.footer-bottom',{y:22,autoAlpha:0,duration:.7},.38),'top 92%');

      let live=true;
      void document.fonts.ready.then(()=>{if(live)ScrollTrigger.refresh();});
      return()=>{live=false;};
    });
    return()=>mm.revert();
  });
  return null;
}
