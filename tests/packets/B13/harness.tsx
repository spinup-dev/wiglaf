// The app around the three pages, as small as can be: it shows the page of the address, and hands over the papers.
import { screens } from 'virtual:sign-in';
import { createRoot } from 'react-dom/client';
import type { Papers } from './built.ts';
import './harness.css';

declare global {
  interface Window {
    papers: Papers;
  }
}
const isAt = (path: string): boolean =>
  new RegExp(`^${path.replace(/:\w+/g, '[^/]+')}/?$`).test(window.location.pathname);
const open = async (): Promise<void> => {
  const root = createRoot(document.getElementById('root') as HTMLElement);
  const load = Object.entries(screens.pages).find(([path]) => isAt(path))?.[1];
  if (!load) return root.render(<h1>Another page of the app</h1>);
  const { Page } = await load();
  root.render(<Page papers={window.papers} />);
};
void open();
