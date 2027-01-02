import type { ComponentType } from 'react';
import type { Drawn } from '../../../contracts/protocol/drawn.ts';
import { Button, Icon } from '../controls/index.ts';
import { Dialog } from './dialog.tsx';
import { noop } from './drawn-data.ts';
import { surfaceMoves } from './drawn-moves.tsx';
import { layoutParts } from './drawn-parts.tsx';
import { Empty } from './empty.tsx';
import { RING } from './focus.ts';
import { Notice } from './notice.tsx';
import { Progress } from './progress.tsx';
import { Sheet } from './sheet.tsx';
import { Skeleton } from './skeleton.tsx';
import { Spent } from './spent.tsx';
import { Step } from './step.tsx';
import { StepBar } from './step-bar.tsx';
import { Toast } from './toast.tsx';

const SHEET_ACTIONS = [
  { icon: 'camera', label: 'Take a photo' },
  { icon: 'picture', label: 'Pick a picture' },
  { icon: 'folder', label: 'Pick a file' },
] as const;

const SPENT_BUTTON =
  'relative flex h-36 min-w-0 flex-1 shrink-0 items-center justify-center gap-7 rounded-button bg-fill-strong px-14 text-ui font-semibold text-ink';

export const drawn: Drawn<ComponentType> = {
  parts: {
    ...layoutParts,
    Sheet: {
      open: () => (
        <Sheet title="Add to your message" closeLabel="Close" onClose={noop}>
          {SHEET_ACTIONS.map((item) => (
            <div key={item.icon} className="relative flex h-44 shrink-0 items-center gap-14">
              <span className="flex shrink-0 text-ink-soft">
                <Icon name={item.icon} size={20} />
              </span>
              <span className="min-w-0 flex-1 text-row leading-140 text-ink">{item.label}</span>
            </div>
          ))}
        </Sheet>
      ),
    },
    Dialog: {
      open: () => (
        <Dialog
          title="Delete “Seating ideas”?"
          onClose={noop}
          actions={
            <>
              <button
                type="button"
                data-part="button"
                data-safe
                className={`relative flex h-36 shrink-0 items-center justify-center gap-7 rounded-button bg-fill-strong px-14 text-ui font-semibold text-ink ${RING}`}
              >
                Keep it
              </button>
              <button
                type="button"
                data-part="button"
                className="relative flex h-36 shrink-0 items-center justify-center gap-7 rounded-button bg-bad-fill px-14 text-ui font-semibold text-bad"
              >
                Delete
              </button>
            </>
          }
        >
          <p className="m-0 text-body leading-150 text-ink-soft">
            It goes for everyone in march-launch. You can bring it back for 30 days.
          </p>
        </Dialog>
      ),
    },
    Toast: {
      'undo.in': () => <Toast text="3 files deleted" undoLabel="Undo" onUndo={noop} />,
      in: () => <Toast text="Budget saved" />,
    },
    Step: {
      done: () => (
        <Step
          state="done"
          hue="amber"
          title="Read the sales sheet"
          sub="1,240 rows, nothing missing"
          className="w-320"
        />
      ),
      now: () => (
        <Step
          state="now"
          hue="amber"
          title="Draw the charts"
          sub="Revenue is done, orders are next"
          className="w-320"
        />
      ),
      next: () => <Step state="next" hue="amber" title="Check it against the sheet" className="w-320" />,
      stopped: () => (
        <Step state="stopped" hue="coral" title="Send the order" sub="Waits for your yes" className="w-320" />
      ),
    },
    StepBar: {
      working: () => <StepBar done={2} of={4} hue="sky" label="2 of 4 steps" className="w-280" />,
      asOf: () => <StepBar done={2} of={4} hue="sky" state="asOf" label="2 of 4 steps" className="w-280" />,
      done: () => <StepBar done={4} of={4} hue="mint" state="done" label="4 of 4 steps" className="w-280" />,
    },
    Progress: {
      rest: () => <Progress value={42} of={100} label="42%" className="w-280" />,
      'hue.rest': () => <Progress value={42} of={100} hue="sky" label="42%" className="w-280" />,
      near: () => <Progress value={84} of={100} label="84%" className="w-280" />,
      full: () => <Progress value={100} of={100} label="100%" className="w-280" />,
    },
    Spent: {
      rest: () => (
        <Spent
          spent={0.42}
          limit={2}
          title="Spent so far"
          amountText="$0.42 of $2.00"
          note="It stops and asks you at $2.00."
          className="w-320"
        />
      ),
      near: () => (
        <Spent
          spent={1.64}
          limit={2}
          title="Spent so far"
          amountText="$1.64 of $2.00"
          note="It stops and asks you at $2.00."
          className="w-320"
        />
      ),
      stopped: () => (
        <Spent
          spent={2}
          limit={2}
          state="stopped"
          title="It stopped at the limit"
          amountText="$2.00 of $2.00"
          actions={
            <>
              <button type="button" data-part="button" className={SPENT_BUTTON}>
                Allow $2 more
              </button>
              <button type="button" data-part="button" className={SPENT_BUTTON}>
                Leave it
              </button>
            </>
          }
          className="w-320"
        />
      ),
    },
    Empty: {
      rest: () => (
        <Empty
          face="people"
          title="Nothing here yet"
          text="Files you and your helpers make will stand here."
          action={<Button label="Add a file" kind="primary" />}
          className="w-420"
        />
      ),
    },
    Skeleton: {
      'rows.in': () => <Skeleton shape="rows" delayMs={0} className="w-420" />,
      'cards.in': () => <Skeleton shape="cards" delayMs={0} className="w-420" />,
      'text.in': () => <Skeleton shape="text" delayMs={0} className="w-420" />,
    },
    Notice: {
      info: () => (
        <Notice tone="info" text="There’s a new version" actionLabel="Load it" onAction={noop} className="w-560" />
      ),
      waiting: () => <Notice tone="waiting" text="You’re offline. This is from 9:04 AM" className="w-560" />,
      bad: () => (
        <Notice tone="bad" text="Your card was turned down" actionLabel="Fix it" onAction={noop} className="w-560" />
      ),
    },
  },
  moves: surfaceMoves,
};
