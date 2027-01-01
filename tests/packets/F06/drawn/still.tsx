// Honest parts and pages for VIS-1.spec.ts. The parts are written as any builder would, with the classes that `node build/look.mjs` prints.
import type { ComponentType } from 'react';

declare global {
  interface Window {
    /** The mockup without its left bar. VIS-1.spec.ts puts it here, and the sample page draws it. */
    samplePage?: string;
  }
}

const Button = () => (
  <div
    data-part="button"
    className="relative flex h-36 shrink-0 items-center justify-center gap-7 rounded-button bg-fill-strong px-14 font-sans font-semibold text-ink text-ui"
  >
    Edit
  </div>
);
/** See-through on the outside, as half of all parts are. */
const Field = () => (
  <div className="relative flex w-320 shrink-0 flex-col gap-7 font-sans text-ink">
    <div className="relative flex shrink-0 text-ui leading-140">Your email</div>
    <div
      data-part="field"
      className="relative box-border flex h-36 shrink-0 items-center gap-10 rounded-button border border-line bg-fill px-14 font-normal text-ink-quiet text-ui"
    >
      <div className="relative flex min-w-0 flex-1 leading-140">name@company.com</div>
    </div>
    <div className="relative flex shrink-0 text-ink-quiet text-small leading-140">We write only about sign-ins</div>
  </div>
);

/** Tailwind lets no picture be wider than its box. The mockups' pictures say their size as an attribute, and may hang over the edge. */
const drawInto = (el: HTMLDivElement | null): void => {
  if (!el) return;
  el.innerHTML = window.samplePage ?? '';
  for (const picture of el.querySelectorAll('img')) {
    const { width, height } = { width: picture.getAttribute('width'), height: picture.getAttribute('height') };
    picture.style.cssText += `;max-width:none;width:${width}px;height:${height}px`;
  }
};
const Page = () => <div style={{ display: 'contents' }} ref={drawInto} />;

export const parts: Record<string, Record<string, ComponentType>> = {
  'sample Button': { 'plain.rest': Button },
  'sample Field': { empty: Field },
};
export const screens: Record<string, ComponentType> = { 'sample page': Page };
