import { useEffect, useState } from 'react';
import { Icon } from './icon.tsx';

export type PictureState = 'loading' | 'shown' | 'failed';

export type PictureProps = {
  source: string;
  alt: string;
  /** The words under a picture that didn't open. */
  failedLabel?: string;
  /** Fixed state for a drawing or a sample; otherwise the picture follows its load. */
  state?: PictureState;
};

type LoadState = 'loading' | 'shown' | 'failed';

/** A photo or a page, small. */
export const Picture = ({ source, alt, failedLabel = '', state: fixed }: PictureProps) => {
  const [loaded, setLoaded] = useState<LoadState>(source ? 'loading' : 'failed');
  useEffect(() => {
    setLoaded(source ? 'loading' : 'failed');
  }, [source]);
  const state = fixed ?? loaded;
  if (state === 'loading')
    return (
      <span className="relative flex shrink-0 w-168 h-112 rounded-button overflow-hidden bg-fill-strong">
        {fixed ? null : (
          <img
            src={source}
            alt=""
            onLoad={() => setLoaded('shown')}
            onError={() => setLoaded('failed')}
            className="hidden"
          />
        )}
      </span>
    );
  if (state === 'shown')
    return (
      <span className="relative flex shrink-0 w-168 h-112 rounded-button overflow-hidden">
        <img
          src={source}
          alt={alt}
          onLoad={() => setLoaded('shown')}
          onError={() => setLoaded('failed')}
          className="flex shrink-0 w-168 h-112 object-cover"
        />
      </span>
    );
  return (
    <span
      role="img"
      aria-label={alt}
      className="relative flex shrink-0 flex-col w-168 h-112 rounded-button overflow-hidden bg-fill items-center justify-center gap-6 text-ink-quiet"
    >
      <Icon name="picture" size={20} />
      <span className="relative flex shrink-0 leading-140 text-tiny font-normal">{failedLabel}</span>
    </span>
  );
};
