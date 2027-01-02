import { useState } from 'react';
import { Icon } from './icon.tsx';

export type PictureState = 'loading' | 'shown' | 'failed';
export type PictureProps = {
  source: string;
  /** What's in it, in words. Empty when it's only there to look at. */
  alt: string;
  /** What it says when it doesn't open. */
  failedLabel: string;
  /** Its size. */
  className?: string;
  /** For a drawing that stands still. By itself it follows its picture. */
  state?: PictureState;
};

const Loaded = ({ source, alt, failedLabel, className, state }: PictureProps) => {
  const [found, setFound] = useState<PictureState>(source ? 'loading' : 'failed');
  const now = state ?? found;
  const box = `relative flex shrink-0 overflow-hidden rounded-button ${className}`;
  if (now === 'failed')
    return (
      <span className={`${box} flex-col items-center justify-center gap-6 bg-fill text-ink-quiet`}>
        <Icon name="picture" size={20} {...(alt ? { label: alt } : {})} />
        <span className="text-center font-normal leading-140 text-tiny">{failedLabel}</span>
      </span>
    );
  return (
    <span aria-busy={now === 'loading'} className={`${box} ${now === 'loading' ? 'bg-fill-strong' : ''}`}>
      <img
        src={source}
        alt={alt}
        onLoad={() => setFound('shown')}
        onError={() => setFound('failed')}
        className={`size-full object-cover transition-opacity time-press ease-press ${now === 'loading' ? 'opacity-0' : ''}`}
      />
    </span>
  );
};
/** A photo or a page, small. A new address starts again from grey. */
export const Picture = ({ className = 'h-112 w-168', ...picture }: PictureProps) => (
  <Loaded key={picture.source} className={className} {...picture} />
);
