import { type ReactElement, type ReactNode, useEffect, useState } from 'react';
import {
  Button,
  Field,
  Menu,
  type MenuItem,
  Picker,
  type PickerItem,
  Tip,
} from '../../../../packages/ui-web/controls/index.ts';
import { Dialog, Sheet } from '../../../../packages/ui-web/surfaces/index.ts';

const tell = (what: string): void => {
  window.told.push(what);
};

const MAKERS: readonly PickerItem[] = ['OpenRouter', 'Anthropic', 'OpenAI', 'Google', 'Mistral'].map((label) => ({
  id: label,
  label,
}));
const Makers = ({ label = 'Who it’s from' }: { label?: string }) => {
  const [value, setValue] = useState('OpenRouter');
  return <Picker label={label} items={MAKERS} value={value} onChange={setValue} className="w-full" />;
};

/** Its parent hears news 50 times a second, also while a list is open. */
const PageCase = ({ children }: { children?: ReactNode }) => {
  const [beats, setBeats] = useState(0);
  useEffect(() => {
    const beat = setInterval(() => setBeats((was) => was + 1), 20);
    return () => clearInterval(beat);
  }, []);
  return (
    <div className="flex flex-col gap-20 p-20" data-beats={beats}>
      <div className="w-280">
        <Makers />
      </div>
      {children}
      <div style={{ height: 260 }} />
      <button type="button" id="beside">
        Beside
      </button>
      <p id="words">Words that can’t be focused</p>
    </div>
  );
};
/** Safari gives the keyboard to no button that's pressed, and a toolbar over a text takes care that it doesn't. */
const NoFocusCase = () => {
  useEffect(() => {
    const hold = (event: MouseEvent) => event.preventDefault();
    document.addEventListener('mousedown', hold);
    return () => document.removeEventListener('mousedown', hold);
  }, []);
  return <PageCase />;
};

type DotsProps = { isMounted?: boolean; label?: string; items: readonly MenuItem[] };
/** "..." and its menu. With isMounted the menu is only in the page while it's open, as a sheet is. */
const Dots = ({ isMounted = false, label = 'More', items }: DotsProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const menu = (
    <Menu
      label={`${label} menu`}
      items={items}
      isOpen={isOpen}
      onClose={() => setIsOpen(false)}
      className="absolute! end-0 top-full z-10 mt-6 w-210"
    />
  );
  return (
    <div className="relative flex w-fit">
      <Button label={label} icon="ellipsis" isIconOnly onPress={() => setIsOpen(!isOpen)} />
      {isMounted && !isOpen ? null : menu}
    </div>
  );
};
const FILE: readonly MenuItem[] = [
  { label: 'Copy the link', icon: 'copy', onPress: () => tell('copy') },
  { label: 'Share', icon: 'share', onPress: () => tell('share') },
  { label: 'Delete', icon: 'trash', bad: true, onPress: () => tell('delete') },
];

const MenuCase = ({ isMounted = false }: { isMounted?: boolean }) => (
  <div className="flex flex-col gap-20 ps-240 pt-20">
    <Dots items={FILE} isMounted={isMounted} />
    <div style={{ height: 200 }} />
    <Dots items={FILE} isMounted={isMounted} label="Second" />
    <button type="button" id="beside">
      Beside
    </button>
  </div>
);

/** "..." then Delete, which asks first. */
const DeleteCase = () => {
  const [isAsking, setIsAsking] = useState(false);
  const close = () => setIsAsking(false);
  return (
    <div className="relative h-800 w-full ps-240">
      <Dots items={[{ label: 'Delete', icon: 'trash', bad: true, onPress: () => setIsAsking(true) }]} />
      <Dialog
        title="Delete “Seating ideas”?"
        isOpen={isAsking}
        withBackdrop
        onClose={close}
        actions={
          <>
            <Button label="Delete" kind="primary" onPress={close} />
            <Button label="Keep it" isSafe onPress={close} />
          </>
        }
      >
        <p>It goes for everyone.</p>
      </Dialog>
    </div>
  );
};

/** "Add a key", as on Sheets: a short list, a secret and two buttons. */
const KeyDialogCase = () => {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <div className="relative h-800 w-full">
      <Dialog
        title="Add a key"
        isOpen={isOpen}
        withBackdrop
        onClose={() => {
          tell('dialog closed');
          setIsOpen(false);
        }}
        actions={<Button label="Check it and save" kind="primary" />}
      >
        <Makers />
        <Field label="The key" kind="secret" className="w-full" />
      </Dialog>
    </div>
  );
};
const KeySheetCase = () => {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <div className="flex h-800 w-full justify-end">
      <Sheet
        title="Add a key"
        closeLabel="Close"
        isOpen={isOpen}
        onClose={() => {
          tell('sheet closed');
          setIsOpen(false);
        }}
      >
        <Makers />
        <Field label="The key" kind="secret" className="w-full" />
      </Sheet>
    </div>
  );
};

/** The signs at the end of a page's head. */
const TipEdgeCase = () => (
  <header className="flex h-68 items-center justify-end gap-8 px-14">
    <Tip text="Search everywhere">
      <Button label="Search everywhere" icon="search" isIconOnly />
    </Tip>
    <Tip text="Share with people and channels">
      <Button label="Share with people and channels" icon="share" isIconOnly />
    </Tip>
  </header>
);

const ScrollCase = () => (
  <div id="scroller" className="relative h-200 w-320 overflow-y-auto">
    <div style={{ height: 130 }} />
    <Makers />
    <div style={{ height: 40 }} />
  </div>
);

export const floatingCases: Record<string, () => ReactElement> = {
  picker: () => <PageCase />,
  'picker-no-focus': NoFocusCase,
  'two-pickers': () => (
    <PageCase>
      <Makers label="Then" />
    </PageCase>
  ),
  menu: () => <MenuCase />,
  'menu-mounted': () => <MenuCase isMounted />,
  delete: DeleteCase,
  'key-dialog': KeyDialogCase,
  'key-sheet': KeySheetCase,
  'tip-edge': TipEdgeCase,
  'picker-scroll': ScrollCase,
};
