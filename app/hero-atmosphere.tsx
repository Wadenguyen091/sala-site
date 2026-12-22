'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createBirdFlock } from './three-birds';
import { createVolumetricClouds } from './volumetric-clouds';

export function HeroAtmosphere() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const target = canvas.current;
    if (!target || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: target,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 30);
    camera.position.z = 5;
    const pointer = new THREE.Vector2();
    const pointerTarget = new THREE.Vector2();
    const clouds = createVolumetricClouds(scene);

    const birds = createBirdFlock(scene, 7, {
      width: 6.8,
      height: 0.68,
      y: 0.72,
      seed: 0.4,
      color: 0xfffdf2,
      opacity: 0.86,
      speed: 0.034,
      rise: 1.05,
      size: 0.00135,
    });

    const resize = () => {
      renderer.setSize(target.clientWidth, target.clientHeight, false);
      camera.aspect = target.clientWidth / target.clientHeight;
      camera.updateProjectionMatrix();
      birds.setAspect(camera.aspect);
    };
    const move = (event: PointerEvent) => {
      pointerTarget.set(event.clientX / innerWidth * 2 - 1, -(event.clientY / innerHeight * 2 - 1));
    };

    let active = true;
    let frame = 0;
    let intro = 1;
    let introTarget = 1;
    const clock = new THREE.Clock();
    const revealClouds = () => {
      introTarget = 0;
    };
    const render = () => {
      frame = requestAnimationFrame(render);
      if (!active) return;
      const time = clock.getElapsedTime();
      pointer.lerp(pointerTarget, 0.035);
      intro += (introTarget - intro) * 0.025;
      clouds.update(time, 1 - intro, pointer);
      birds.update(time);
      camera.position.x = pointer.x * 0.08;
      camera.position.y = pointer.y * 0.04;
      renderer.render(scene, camera);
    };

    const observer = new IntersectionObserver((entries) => {
      active = entries[0]?.isIntersecting ?? true;
    }, { threshold: 0.01 });
    observer.observe(target);
    resize();
    render();
    addEventListener('resize', resize);
    addEventListener('pointermove', move, { passive: true });
    addEventListener('sala:cloud-reveal', revealClouds);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      removeEventListener('resize', resize);
      removeEventListener('pointermove', move);
      removeEventListener('sala:cloud-reveal', revealClouds);
      clouds.dispose();
      birds.dispose();
      renderer.dispose();
    };
  }, []);

  return <canvas ref={canvas} className="hero-gl" aria-hidden="true" />;
}
