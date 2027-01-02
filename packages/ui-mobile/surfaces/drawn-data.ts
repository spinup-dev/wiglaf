import type { TableColumn, TableRow } from './table.tsx';

export const noop = () => undefined;

const RUPEE = '\u20B9';

export const TABLE_COLUMNS: readonly TableColumn[] = [
  { id: 'who', label: 'Who', kind: 'primary' },
  { id: 'worth', label: 'Worth', kind: 'money' },
];

export const TABLE_ROWS: readonly TableRow[] = [
  { id: '1', cells: { who: 'LightHouse Audio', worth: `${RUPEE}98,000` } },
  { id: '2', cells: { who: 'Pixel & Pine', worth: `${RUPEE}35,000` } },
  { id: '3', cells: { who: 'Bloom & Co', worth: `${RUPEE}17,000` } },
];

export const SHEET_ACTIONS = [
  { icon: 'camera', label: 'Take a photo' },
  { icon: 'picture', label: 'Pick a picture' },
  { icon: 'folder', label: 'Pick a file' },
] as const;

export const COPY = {
  barTitle: 'March launch budget',
  more: 'More',
  barSub: 'Saved at 9:08 AM',
  barOnlyTitle: 'Library',
  panelTitle: 'Weekly sales page',
  panelSub: 'Drawing the charts',
  panelSteps: '3 of 4 steps',
  rowTitle: 'Contract for Kaveri Textiles',
  rowSub: 'Quill, finished 8:52 AM',
  smallRowTitle: 'Venue comparison',
  smallRowEnd: '9:08 AM',
  tableEmptyTitle: 'Nobody is waiting',
  tableEmptySub: 'New ones show up here by themselves.',
  sheetTitle: 'Add to your message',
  dialogTitle: 'Delete “Seating ideas”?',
  dialogBody: 'It goes for everyone in march-launch. You can bring it back for 30 days.',
  keepIt: 'Keep it',
  del: 'Delete',
  toastSaved: 'Budget saved',
  toastDeleted: '3 files deleted',
  undo: 'Undo',
  stepDoneTitle: 'Read the sales sheet',
  stepDoneSub: '1,240 rows, nothing missing',
  stepNowTitle: 'Draw the charts',
  stepNowSub: 'Revenue is done, orders are next',
  stepNextTitle: 'Check it against the sheet',
  stepStoppedTitle: 'Send the order',
  stepStoppedSub: 'Waits for your yes',
  stepBar2: '2 of 4 steps',
  stepBar4: '4 of 4 steps',
  progress42: '42%',
  progress84: '84%',
  progress100: '100%',
  spentLabel: 'Spent so far',
  spentRest: '$0.42 of $2.00',
  spentNear: '$1.64 of $2.00',
  spentNote: 'It stops and asks you at $2.00.',
  stoppedTitle: 'It stopped at the limit',
  spentFull: '$2.00 of $2.00',
  allowMore: 'Allow $2 more',
  leaveIt: 'Leave it',
  emptyTitle: 'Nothing here yet',
  emptyText: 'Files you and your helpers make will stand here.',
  addFile: 'Add a file',
  noticeNew: 'There’s a new version',
  loadIt: 'Load it',
  noticeOffline: 'You’re offline. This is from 9:04 AM',
  noticeBad: 'Your card was turned down',
  fixIt: 'Fix it',
  waitTitle: 'March launch budget',
  waitSub: 'Ledger, updated 9:04 AM',
  waitEnd: 'Scout, 3 options',
  row1Title: 'Draft for Pixel & Pine',
  row1Sub: 'Quill, 8:52 AM',
  row2Sub: 'Ledger, 9:04 AM',
  row3Title: 'Sound quote from LightHouse',
  row3Sub: 'Scout, just now',
  spentMotionLabel: 'Spent so far',
  limitSay0: 'Stops at $2.00',
  limitSay1: '$0.38 left before the limit',
  limitSay2: 'Stopped at the limit',
} as const;

/** What the running sum says as the limit comes near: $1.42 of $2.00. */
export const formatLimitSum = (value: number): string => {
  const hundredths = Math.round(value * 100);
  const whole = Math.trunc(hundredths / 100);
  const part = `${hundredths - whole * 100}`.padStart(2, '0');
  return ['$', whole, '.', part, ' of $2.00'].join('');
};

const PHONE_BUTTON =
  'relative flex h-44 min-w-0 flex-1 shrink-0 flex-row items-center justify-center gap-7 rounded-button bg-fill-strong px-14 active:bg-fill-hover focus-ring';
export const PHONE_BUTTON_CLASS = PHONE_BUTTON;
export const PHONE_DANGER_CLASS =
  'relative flex h-44 min-w-0 flex-1 shrink-0 flex-row items-center justify-center gap-7 rounded-button bg-bad-fill px-14 active:bg-bad-fill focus-ring';
export const PHONE_PRIMARY_CLASS =
  'relative flex h-44 shrink-0 flex-row items-center justify-center gap-7 rounded-button bg-ink px-14 active:bg-ink-soft focus-ring';
export const PHONE_ICON_BUTTON_CLASS =
  'relative flex h-44 w-44 shrink-0 flex-row items-center justify-center rounded-button active:bg-fill focus-ring';
