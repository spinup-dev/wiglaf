// A page of its own for what only a real one shows: the parts are held by parents with state, in React's strict mode.
import { type ReactElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { controlCases } from './cases-controls.tsx';
import { floatingCases } from './cases-floating.tsx';
import './harness.css';

const cases: Record<string, () => ReactElement> = { ...controlCases, ...floatingCases };
const root = createRoot(document.getElementById('root') as HTMLElement);

declare global {
  interface Window {
    mountCase: (name: string) => void;
    /** What the parts told their parents, in order. */
    told: string[];
  }
}
window.told = [];
window.mountCase = (name) => {
  const Case = cases[name];
  if (!Case) throw new Error(`no case called ${name}`);
  root.render(
    <StrictMode>
      <Case key={name} />
    </StrictMode>,
  );
};
