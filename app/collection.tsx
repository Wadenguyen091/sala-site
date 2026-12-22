'use client';

import { useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { Asset } from './sections';

gsap.registerPlugin(useGSAP);

const categories=[['Căn hộ','8 dự án','imgProperty1A.png'],['Nhà phố','2 dự án','imgProperty1B.png'],['Biệt thự','3 dự án','imgProperty1C.png']] as const;
const projects=[
  {name:'SAROMA VILLA',image:'imgHover.png',category:'Biệt thự'},
  {name:'SAVELA',image:'imgHover1.png',category:'Nhà phố'},
  {name:'SARENE',image:'imgHover2.png',category:'Căn hộ'},
] as const;

export function Collection(){
  const root=useRef<HTMLElement>(null);
  const [category,setCategory]=useState('Tất cả');
  const [project,setProject]=useState<string|null>(null);
  const visible=category==='Tất cả'?projects:projects.filter(item=>item.category===category);
  useGSAP(()=>{gsap.fromTo('.project-card',{autoAlpha:0,y:24},{autoAlpha:1,y:0,duration:.65,stagger:.08,ease:'power3.out'});},{scope:root,dependencies:[category],revertOnUpdate:true});
  const chooseCategory=(name:string)=>{setCategory(name);setProject(null);requestAnimationFrame(()=>document.querySelector('#projects')?.scrollIntoView({behavior:'smooth',block:'center'}));};
  return <section id="collection" className="collection section" ref={root}><h2>Những sắc thái<br/>của một chuẩn sống tinh hoa</h2><div className="collection-intro"><a className="pill" href="#projects">KHÁM PHÁ BỘ SƯU TẬP</a><p>Từ những không gian sống được chọn lọc đến những dấu ấn kiến trúc riêng biệt, mỗi bộ sưu tập tại Sala mang một sắc thái riêng, cùng góp phần tạo nên bản giao hưởng tinh hoa của toàn khu đô thị.</p></div><div className="category-grid">{categories.map(([name,count,image])=><button type="button" className={'category-card '+(category===name?'selected':'')} aria-pressed={category===name} onClick={()=>chooseCategory(name)} key={name}><Asset name={image} alt={name}/><h3>{name}</h3><p>{count}</p></button>)}</div><div id="projects" className="projects"><div className="section-heading"><h2>Dự án nổi bật</h2><div className="filter-pills" aria-label="Lọc dự án">{['Tất cả',...categories.map(item=>item[0])].map(name=><button type="button" className={'pill '+(category===name?'':'outline')} aria-pressed={category===name} onClick={()=>{setCategory(name);setProject(null);}} key={name}>{name}</button>)}</div></div><div className="project-grid">{visible.map(({name,image})=><button type="button" className={'project-card '+(project===name?'selected':'')} aria-pressed={project===name} onClick={()=>setProject(current=>current===name?null:name)} key={name}><Asset name={image} alt={'Phối cảnh dự án '+name}/><h3>{name}</h3></button>)}</div></div></section>;
}
