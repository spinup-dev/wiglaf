import type { Trade } from '@app/brand';
import type { ReactNode } from 'react';
import { BrandFigure } from './brand-svg.tsx';

export type EmptyProps = {
  face: Trade;
  title: string;
  text: string;
  action?: ReactNode;
  className?: string;
};

/** Nothing here yet, and the one thing to do about it. */
export const Empty = ({ face, title, text, action, className = '' }: EmptyProps) => (
  <div className={`relative flex shrink-0 flex-col items-center gap-10 px-20 py-26 ${className}`.trim()}>
    <BrandFigure trade={face} size={72} mood="smile" shield />
    <h2 className="m-0 text-h3 leading-120 text-ink">{title}</h2>
    <p className="m-0 text-center text-body leading-150 text-ink-quiet">{text}</p>
    {action ? <div className="mt-4 flex shrink-0">{action}</div> : null}
  </div>
);
