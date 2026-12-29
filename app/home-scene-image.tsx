import { useEffect, useRef, useState } from 'react';

export function SceneImage({
  name,
  alt = '',
  mobile,
}: {
  name: string;
  alt?: string;
  mobile?: string;
}) {
  const preview = useRef<HTMLImageElement>(null);
  const [source, setSource] = useState<string>();

  useEffect(() => {
    const image = preview.current;
    if (!image) return;
    let active = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        void import('./home-scene-previews').then(
          ({ scenePreviews }) => {
            if (active) setSource(scenePreviews[name]);
          },
          () => {
            // The full-size picture can still load independently.
          },
        );
      },
      { rootMargin: '1800px 0px' },
    );
    observer.observe(image);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [name]);

  return (
    <>
      <img ref={preview} className="home-cover" src={source} alt={alt} />
      <picture>
        {mobile && (
          <source media="(max-width: 760px)" srcSet={'/assets/' + mobile} />
        )}
        <img
          className="home-cover home-scene-full"
          src={'/assets/' + name}
          alt=""
          loading="lazy"
          decoding="async"
          onLoad={(event) => {
            event.currentTarget.dataset.loaded = '';
          }}
        />
      </picture>
    </>
  );
}
