import { useEffect, useState } from 'react';

export type SkeletonShape = 'rows' | 'cards' | 'text';

export type SkeletonProps = {
  shape: SkeletonShape;
  /** Nothing is shown before 200 ms by default. Pass 0 when the caller already waited. */
  delayMs?: number;
  label?: string;
  className?: string;
};

const DELAY_MS = 200;
const ROW_BARS = [
  ['w-190', 'w-110'],
  ['w-150', 'w-130'],
  ['w-170', 'w-90'],
] as const;
const TEXT_SHARES = ['96%', '88%', '52%'] as const;

const SkeletonRows = ({ className }: { className: string }) => (
  <div className={`relative flex shrink-0 flex-col animate-wait ${className}`.trim()}>
    {ROW_BARS.map(([top, bottom]) => (
      <div key={top} className="relative flex h-58 shrink-0 items-center gap-12 border-b border-line">
        <div className="h-36 w-36 shrink-0 rounded-button bg-fill-strong" />
        <div className="relative flex shrink-0 flex-col gap-7">
          <div className={`h-12 rounded-full bg-fill-strong ${top}`} />
          <div className={`h-10 rounded-full bg-fill-strong ${bottom}`} />
        </div>
      </div>
    ))}
  </div>
);

const SkeletonCards = ({ className }: { className: string }) => (
  <div className={`relative flex shrink-0 gap-12 animate-wait ${className}`.trim()}>
    {[0, 1].map((card) => (
      <div
        key={card}
        className="relative flex min-w-0 flex-1 shrink-0 flex-col gap-10 rounded-button border border-line bg-panel p-14"
      >
        <div className="h-80 w-full shrink-0 rounded-button bg-fill-strong" />
        <div className="h-12 rounded-full bg-fill-strong" style={{ width: '70%' }} />
      </div>
    ))}
  </div>
);

const SkeletonText = ({ className }: { className: string }) => (
  <div className={`relative flex shrink-0 flex-col gap-10 animate-wait ${className}`.trim()}>
    {TEXT_SHARES.map((share) => (
      <div key={share} className="h-12 rounded-full bg-fill-strong" style={{ width: share }} />
    ))}
  </div>
);

/** The shape of what is coming. After 200 ms, never before. */
export const Skeleton = ({ shape, delayMs = DELAY_MS, label, className = '' }: SkeletonProps) => {
  const [isVisible, setIsVisible] = useState(delayMs <= 0);

  useEffect(() => {
    if (delayMs <= 0) {
      setIsVisible(true);
      return undefined;
    }
    setIsVisible(false);
    const timer = window.setTimeout(() => setIsVisible(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [delayMs]);

  if (!isVisible) return null;

  const content =
    shape === 'rows' ? (
      <SkeletonRows className={className} />
    ) : shape === 'cards' ? (
      <SkeletonCards className={className} />
    ) : (
      <SkeletonText className={className} />
    );

  return label ? (
    <div role="status" aria-busy="true" aria-label={label} className="contents">
      {content}
    </div>
  ) : (
    content
  );
};
