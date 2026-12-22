'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createBirdFlock } from './three-birds';

export function MapBirds(){
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const target=canvas.current;if(!target||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    let renderer:THREE.WebGLRenderer;try{renderer=new THREE.WebGLRenderer({canvas:target,alpha:true,antialias:true});}catch{return;}
    renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
    const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(42,1,.1,20);camera.position.z=5;
    const birds=createBirdFlock(scene,7,{width:6.2,height:.82,y:-.48,seed:1.2,opacity:.72,color:0xfffdf5,speed:.029,rise:.8,size:.0011});
    const resize=()=>{renderer.setSize(target.clientWidth,target.clientHeight,false);camera.aspect=target.clientWidth/target.clientHeight;camera.updateProjectionMatrix();birds.setAspect(camera.aspect);};let frame=0,active=true;const clock=new THREE.Clock();
    const draw=()=>{frame=requestAnimationFrame(draw);if(!active)return;birds.update(clock.getElapsedTime());renderer.render(scene,camera);};
    const observer=new IntersectionObserver(entries=>{active=entries[0]?.isIntersecting??true;},{threshold:.01});observer.observe(target);resize();draw();addEventListener('resize',resize);
    return()=>{cancelAnimationFrame(frame);observer.disconnect();removeEventListener('resize',resize);birds.dispose();renderer.dispose();};
  },[]);
  return <canvas className="map-birds" ref={canvas} aria-hidden="true"/>;
}
