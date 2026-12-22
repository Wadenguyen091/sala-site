import { useEffect, useRef } from 'react';
import { Asset } from './sections';

const collections = ['Nhà phố', 'Biệt thự', 'Căn hộ', 'Sky Villas'];

export function CollectionCarousel() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track) return;
    const original = track.children[1] as HTMLElement;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let cycle = 0;
    let offset = 0;
    let visible = false;
    let frame = 0;
    let previousTime = 0;
    let resumeAt = 0;
    let drag: { id: number; x: number; moved: boolean } | undefined;
    let suppressClick = false;

    function draw() {
      if (!cycle || !track) return;
      offset = ((((offset + cycle / 2) % cycle) + cycle) % cycle) - cycle / 2;
      track.style.transform = `translate3d(${offset}px, 0, 0)`;
    }

    function animate(time: number) {
      if (previousTime && !drag && time >= resumeAt) {
        offset -= Math.min(time - previousTime, 32) * 0.045;
        draw();
      }
      previousTime = time;
      frame = requestAnimationFrame(animate);
    }

    function syncAnimation() {
      cancelAnimationFrame(frame);
      previousTime = 0;
      if (visible && !reducedMotion.matches)
        frame = requestAnimationFrame(animate);
    }

    function measure() {
      const nextCycle =
        original.offsetLeft -
        (track?.firstElementChild as HTMLElement).offsetLeft;
      if (cycle) offset *= nextCycle / cycle;
      cycle = nextCycle;
      draw();
    }

    function startDrag(event: PointerEvent) {
      if (!event.isPrimary || event.button !== 0 || !viewport) return;
      suppressClick = false;
      drag = { id: event.pointerId, x: event.clientX, moved: false };
    }

    function moveDrag(event: PointerEvent) {
      if (!viewport || !drag || event.pointerId !== drag.id) return;
      const distance = event.clientX - drag.x;
      if (!drag.moved) {
        if (Math.abs(distance) < 6) return;
        drag.moved = true;
        suppressClick = true;
        viewport.setPointerCapture(event.pointerId);
      }
      offset += distance;
      drag.x = event.clientX;
      draw();
    }

    function stopDrag(event: PointerEvent) {
      if (event.pointerId !== drag?.id) return;
      if (event.type === 'lostpointercapture' && event.target !== viewport)
        return;
      if (event.type === 'pointerleave' && drag.moved) return;
      drag = undefined;
      resumeAt = performance.now() + 1200;
    }

    function preventDragClick(event: MouseEvent) {
      if (!suppressClick || !event.detail) return;
      event.preventDefault();
      event.stopPropagation();
      suppressClick = false;
    }

    function moveByKey(event: KeyboardEvent) {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      offset +=
        ((event.key === 'ArrowLeft' ? 1 : -1) * cycle) / collections.length;
      resumeAt = performance.now() + 1200;
      draw();
    }

    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncAnimation();
    });
    const resize = new ResizeObserver(measure);
    measure();
    intersection.observe(viewport);
    resize.observe(original);
    reducedMotion.addEventListener('change', syncAnimation);
    viewport.addEventListener('pointerdown', startDrag);
    viewport.addEventListener('pointermove', moveDrag);
    viewport.addEventListener('pointerup', stopDrag);
    viewport.addEventListener('pointercancel', stopDrag);
    viewport.addEventListener('pointerleave', stopDrag);
    viewport.addEventListener('lostpointercapture', stopDrag);
    viewport.addEventListener('click', preventDragClick, true);
    viewport.addEventListener('keydown', moveByKey);
    return () => {
      intersection.disconnect();
      resize.disconnect();
      cancelAnimationFrame(frame);
      reducedMotion.removeEventListener('change', syncAnimation);
      viewport.removeEventListener('pointerdown', startDrag);
      viewport.removeEventListener('pointermove', moveDrag);
      viewport.removeEventListener('pointerup', stopDrag);
      viewport.removeEventListener('pointercancel', stopDrag);
      viewport.removeEventListener('pointerleave', stopDrag);
      viewport.removeEventListener('lostpointercapture', stopDrag);
      viewport.removeEventListener('click', preventDragClick, true);
      viewport.removeEventListener('keydown', moveByKey);
    };
  }, []);

  return (
    <div
      ref={viewportRef}
      className="home-collection-viewport"
      role="region"
      aria-label="Bộ sưu tập không gian sống Sala"
      tabIndex={0}
    >
      <div ref={trackRef} className="home-collection-track">
        {[-1, 0, 1].map((group) => (
          <div
            key={group}
            className="home-collection-grid"
            aria-hidden={group !== 0 || undefined}
          >
            {collections.map((label, index) => (
              <article key={label}>
                <Asset name={`dev/imgWebCollectionCard${index || ''}.png`} />
                <div className="home-collection-caption">
                  <h3>{label}</h3>
                  <button
                    type="button"
                    className="home-collection-card-button"
                    aria-label={label}
                    tabIndex={group === 0 ? undefined : -1}
                    data-unavailable
                  >
                    <span className="home-collection-arrow">
                      <Asset name="dev/img2.svg" />
                    </span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
