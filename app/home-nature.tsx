'use client';

import { useState } from 'react';
import { SceneImage } from './home-scene-image';
import { Asset } from './sections';

const slides = [
  {
    image: 'dev/values-nature.webp',
    alt: 'Mặt nước và nhạc nước giữa khu đô thị SALA',
    title: 'Nền âm tự nhiên',
    description:
      'Thiên nhiên, ánh sáng và kiến trúc tạo nên nền tảng cân bằng cho nhịp sống, an yên nhưng vẫn kết nối với năng lượng đô thị.',
  },
  {
    image: 'dev/values-experience.webp',
    alt: 'Công viên ven sông và không gian cộng đồng tại khu đô thị SALA',
    title: 'Dòng chảy trải nghiệm',
    description:
      'Con người, cộng đồng, dịch vụ và tiện ích được kết nối liền mạch, tạo nên những trải nghiệm liên tục trong từng nhịp sống.',
  },
  {
    image: 'dev/values-style.webp',
    alt: 'Bến du thuyền và phố đi bộ ven sông tại khu đô thị SALA',
    title: 'Dấu ấn phong cách sống',
    description:
      'Từ những trải nghiệm được chọn lọc và cộng đồng đa dạng, Sala hình thành một phong cách sống tinh tế, hiện đại và giàu cảm xúc — mang bản sắc riêng.',
  },
] as const;

export function Nature() {
  const [index, setIndex] = useState(0);
  const slide = slides[index];
  const move = (steps: number) => {
    setIndex((current) => (current + steps + slides.length) % slides.length);
  };

  return (
    <section
      id="Values"
      className="home-nature"
      data-node-id="36050:28311"
      aria-label="Những lớp giá trị"
    >
      {slides.map(({ image, alt }, position) => (
        <div
          className="home-nature-images"
          data-active={position === index}
          aria-hidden={position !== index}
          key={image}
        >
          <div className="home-nature-backdrop" aria-hidden="true">
            <SceneImage name={image} />
          </div>
          <div className="home-nature-foreground">
            <SceneImage name={image} alt={alt} />
          </div>
        </div>
      ))}
      <div
        className="home-nature-caption"
        aria-live="polite"
        aria-atomic="true"
      >
        <h2>{slide.title}</h2>
        <p>{slide.description}</p>
      </div>
      <div className="home-nature-controls">
        <button type="button" aria-label="Slide trước" onClick={() => move(-1)}>
          <Asset name="dev/img2.svg" />
        </button>
        <button type="button" aria-label="Slide sau" onClick={() => move(1)}>
          <Asset name="dev/img2.svg" />
        </button>
      </div>
    </section>
  );
}
