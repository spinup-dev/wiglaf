import type { NavAccount, NavHelper, NavItem } from './sidebar.tsx';
import type { TableColumn, TableRow } from './table.tsx';

export const noop = () => undefined;

const RUPEE = '\u20B9';

export const NAV_ITEMS: readonly NavItem[] = [
  { id: 'today', href: '/', label: 'Today', icon: 'house' },
  { id: 'tasks', href: '/tasks', label: 'Tasks', icon: 'list-checks', count: 3 },
  { id: 'library', href: '/library', label: 'Library', icon: 'library' },
  { id: 'helpers', href: '/helpers', label: 'Helpers', icon: 'users' },
  { id: 'schedule', href: '/schedule', label: 'Schedule', icon: 'calendar' },
  { id: 'tools', href: '/tools', label: 'Tools', icon: 'layout-grid' },
  { id: 'customers', href: '/customers', label: 'Customers', icon: 'contacts' },
  { id: 'connections', href: '/connections', label: 'Connections', icon: 'plug' },
];

export const CHANNELS: readonly NavItem[] = [
  { id: 'march', href: '/c/march-launch', label: 'march-launch', icon: 'hash' },
  { id: 'vendors', href: '/c/vendors', label: 'vendors', icon: 'hash' },
];

export const HELPERS: readonly NavHelper[] = [
  { id: 'scout', href: '/h/scout', trade: 'web', name: 'Scout', status: 'On a website' },
  { id: 'fixer', href: '/h/fixer', trade: 'code', name: 'Fixer', status: 'Running checks' },
  { id: 'ledger', href: '/h/ledger', trade: 'numbers', name: 'Ledger', status: 'Drawing charts' },
  { id: 'quill', href: '/h/quill', trade: 'writing', name: 'Quill', status: 'Writing' },
];

export const ACCOUNT: NavAccount = {
  initial: 'M',
  name: 'Meera',
  workspace: 'Lantern Events',
  spentPercent: 37,
  spentLabel: 'Spent today',
  spentText: '$1.84 of $5',
  href: '/settings',
};

export const TABLE_COLUMNS: readonly TableColumn[] = [
  { id: 'who', label: 'Who', kind: 'primary' },
  { id: 'since', label: 'Since', kind: 'quiet' },
  { id: 'worth', label: 'Worth', kind: 'money' },
];

export const TABLE_ROWS: readonly TableRow[] = [
  { id: '1', cells: { who: 'LightHouse Audio', since: '6 days', worth: `${RUPEE}98,000` } },
  { id: '2', cells: { who: 'Pixel & Pine', since: '3 hours', worth: `${RUPEE}35,000` } },
  { id: '3', cells: { who: 'Bloom & Co', since: 'Yesterday', worth: `${RUPEE}17,000` } },
];

export const COPY = {
  panelTitle: 'Weekly sales page',
  panelSub: 'Drawing the charts',
  panelSteps: '3 of 4 steps',
  paneTitle: 'Tasks',
  paneSub: '9 open, 3 need you',
  paneBody: 'The page',
  sideLabel: 'Task details',
  sideSub: 'Every Tuesday at 8, from your sales sheet.',
  segNow: 'Now',
  segNext: 'Up next',
  segDone: 'Done',
  newTask: 'New task',
  library: 'Library',
  add: 'Add',
  channels: 'Channels',
  newChannel: 'New channel',
  workingNow: 'Working now',
  search: 'Search',
  mainNav: 'Main navigation',
  settingsItem: 'Your day and look',
  rowTitle: 'Contract for Kaveri Textiles',
  rowSub: 'Quill, finished 8:52 AM',
  smallRowTitle: 'Venue comparison',
  smallRowEnd: '9:08 AM',
  tableEmptyTitle: 'Nobody is waiting',
  tableEmptySub: 'New ones show up here by themselves.',
  dialogTitle: 'Delete “Seating ideas”?',
  dialogBody: 'It goes for everyone in march-launch. You can bring it back for 30 days.',
  keepIt: 'Keep it',
  del: 'Delete',
  toastSaved: 'Budget saved',
  toastDeleted: '3 files deleted',
  undo: 'Undo',
  waitRow2Title: 'March launch budget',
  waitRow2Sub: 'Ledger, updated 9:04 AM',
  waitRow3Sub: 'Scout, 3 options',
  row1Title: 'Draft for Pixel & Pine',
  row1Sub: 'Quill, 8:52 AM',
  row2Sub: 'Ledger, 9:04 AM',
  row3Title: 'Sound quote from LightHouse',
  row3Sub: 'Scout, just now',
  spentLabel: 'Spent so far',
  limitSay0: 'Stops at $2.00',
  limitSay1: '$0.38 left before the limit',
  limitSay2: 'Stopped at the limit',
} as const;

export const formatLimitSum = (value: number): string => {
  const cents = Math.round(value * 100);
  const whole = Math.floor(cents / 100);
  const rem = String(cents % 100).padStart(2, '0');
  return `$${whole}.${rem} of $2.00`;
};
