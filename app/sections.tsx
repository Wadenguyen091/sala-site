/* oxlint-disable next/no-img-element -- Serve exact local Figma exports without a remote image optimizer. */
import type { CSSProperties } from 'react';
import { firstPaintAssets } from './home-first-paint';

export function Asset({
  name,
  alt = '',
  className = '',
  eager = false,
  srcSet,
  sizes,
}: {
  name: string;
  alt?: string;
  className?: string;
  eager?: boolean;
  srcSet?: string;
  sizes?: string;
}) {
  return (
    <img
      src={firstPaintAssets[name] ?? `/assets/${name}`}
      alt={alt}
      srcSet={srcSet}
      sizes={sizes}
      className={className}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
    />
  );
}
export const background = (name: string): CSSProperties => ({
  backgroundImage: `url('/assets/${name}')`,
});
