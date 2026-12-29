import { scenePreviews } from './home-scene-previews';

export function SceneImage({
  name,
  alt = '',
  mobile,
  preview,
}: {
  name: string;
  alt?: string;
  mobile?: string;
  preview?: string;
}) {
  return (
    <>
      <img
        className="home-cover"
        src={preview ? '/assets/' + preview : scenePreviews[name]}
        loading={preview ? 'lazy' : undefined}
        alt={alt}
      />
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
