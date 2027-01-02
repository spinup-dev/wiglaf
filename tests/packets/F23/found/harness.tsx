import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Dialog, Panel, Sheet, Toast, ToastStack } from '../../../../packages/ui-web/surfaces/index.ts';
import './harness.css';

const noop = () => undefined;

const PanelCase = () => {
  const [count, setCount] = useState(0);
  return (
    <Panel href="#somewhere" onPress={() => setCount((value) => value + 1)} className="w-200 p-14">
      <span data-count={count}>Count</span>
    </Panel>
  );
};

const ToastTimerCase = () => {
  const [gone, setGone] = useState(false);
  return gone ? (
    <div id="gone">gone</div>
  ) : (
    <Toast text="Budget saved" durationMs={5000} onDismiss={() => setGone(true)} />
  );
};

const cases: Record<string, () => React.ReactElement> = {
  'safe-focus': () => (
    <Dialog
      title="Delete “Seating ideas”?"
      onClose={noop}
      actions={
        <>
          <button type="button">Delete</button>
          <button type="button" data-safe>
            Keep it
          </button>
        </>
      }
    >
      <p>It goes for everyone.</p>
    </Dialog>
  ),
  'dialog-trap': () => (
    <>
      <button type="button" id="behind-before">
        Behind before
      </button>
      <Dialog
        title="Delete “Seating ideas”?"
        onClose={noop}
        actions={
          <>
            <button type="button" data-safe>
              Keep it
            </button>
            <button type="button">Delete</button>
          </>
        }
      >
        <p>It goes for everyone.</p>
      </Dialog>
      <button type="button" id="behind-after">
        Behind after
      </button>
    </>
  ),
  'sheet-trap': () => (
    <>
      <button type="button" id="behind-before">
        Behind before
      </button>
      <Sheet title="Add to your message" closeLabel="Close" onClose={noop}>
        <div>Take a photo</div>
      </Sheet>
      <button type="button" id="behind-after">
        Behind after
      </button>
    </>
  ),
  'toast-timer': () => <ToastTimerCase />,
  'toast-swipe': () => (
    <div className="relative h-240 w-420">
      <ToastStack items={[{ id: 'one', text: '3 files deleted' }]} className="h-full w-full" />
    </div>
  ),
  'panel-href': () => <PanelCase />,
  'toast-long': () => (
    <div className="w-320">
      <Toast
        text="A very long message that keeps going well past what one line of a toast can hold on a narrow screen"
        durationMs={0}
      />
    </div>
  ),
  'sheet-long': () => (
    <div className="w-420">
      <Sheet
        title="A very long sheet title that keeps going past one line and into the content below it"
        closeLabel="Close"
        onClose={noop}
      >
        <div data-content>Take a photo</div>
      </Sheet>
    </div>
  ),
};

const App = ({ name }: { name: string }) => {
  const Case = cases[name];
  return Case ? <Case /> : <div>ready</div>;
};

const root = createRoot(document.getElementById('root') as HTMLElement);
root.render(<App name="ready" />);

declare global {
  interface Window {
    mountCase: (name: string) => void;
  }
}
window.mountCase = (name: string) => root.render(<App name={name} />);
