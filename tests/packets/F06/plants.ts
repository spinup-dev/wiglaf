// The differences that VIS-1 plants. Each `change` runs in the page, so it may use nothing from outside itself.
export type Plant = {
  what: string;
  screen: string;
  /** What is changed: a selector, and which one of those it finds. */
  at: string;
  nth?: number;
  change: (el: HTMLElement) => void | Promise<void>;
  /** The fault has to name what was changed. */
  says: RegExp[];
};

const setWords = {
  missing: (el: HTMLElement) => {
    el.textContent = 'New';
  },
  extra: (el: HTMLElement) => {
    el.textContent = 'New task now';
  },
  letter: (el: HTMLElement) => {
    el.textContent = 'New tusk';
  },
};
/** Each icon is a picture with its color written into it. */
const paintIcon = async (el: HTMLElement): Promise<void> => {
  const icon = el as HTMLImageElement;
  const head = 'data:image/svg+xml;base64,';
  const drawing = atob(icon.src.slice(head.length));
  icon.src = head + btoa(drawing.replaceAll(icon.dataset.ink ?? '', '#FF6B4A'));
  await icon.decode();
};
/** Six steps of 255 away from what it was, towards the middle. */
const shiftGround = (el: HTMLElement): void => {
  const now = (getComputedStyle(el).backgroundColor.match(/\d+/g) ?? []).slice(0, 3).map(Number);
  el.style.background = `rgb(${now.map((v) => (v > 127 ? v - 6 : v + 6)).join(', ')})`;
};
const PRIMARY = '[data-part="primary"]';
const COMPOSER = '[data-part="composer"]';

/** Twenty with the mix of themes, which VIS-1.spec.ts makes itself. */
export const PLANTS: Plant[] = [
  {
    what: 'a box moved 6 px',
    screen: 'Tasks',
    at: PRIMARY,
    change: (el) => {
      el.style.left = '6px';
    },
    says: [/^primary: left is /],
  },
  {
    what: 'a wider box',
    screen: 'Tasks',
    at: '[data-part="segments"]',
    change: (el) => {
      el.style.width = `${el.getBoundingClientRect().width + 6}px`;
    },
    says: [/^segments: width is /],
  },
  {
    what: 'another ground color, 6 of 255 away',
    screen: 'Tasks',
    at: '[data-part="button"]',
    change: shiftGround,
    says: [/^button 1: ground is /],
  },
  {
    what: 'another word color',
    screen: 'Tasks',
    at: PRIMARY,
    change: (el) => {
      el.style.color = '#FF6B4A';
    },
    says: [/^primary: words are #FF6B4A/],
  },
  {
    what: 'a corner that is 2 px bigger',
    screen: 'Tasks',
    at: PRIMARY,
    change: (el) => {
      el.style.borderRadius = '10px';
    },
    says: [/^primary: corners are 10 10 10 10, drawn 8 8 8 8/],
  },
  { what: 'a missing word', screen: 'Tasks', at: PRIMARY, change: setWords.missing, says: [/missing: task$/] },
  { what: 'an extra word', screen: 'Tasks', at: PRIMARY, change: setWords.extra, says: [/aren't drawn: now$/] },
  {
    what: 'one letter changed',
    screen: 'Tasks',
    at: PRIMARY,
    change: setWords.letter,
    says: [/missing: task$/, /aren't drawn: tusk$/],
  },
  {
    what: 'letters that are 1 px bigger',
    screen: 'Tasks',
    at: PRIMARY,
    change: (el) => {
      el.style.fontSize = '15px';
    },
    says: [/^primary: letters are 15 px, drawn 14/],
  },
  {
    what: 'another weight',
    screen: 'Tasks',
    at: PRIMARY,
    change: (el) => {
      el.style.fontWeight = '500';
    },
    says: [/^primary: letters weigh 500, drawn 600/],
  },
  {
    what: 'another font',
    screen: 'Tasks',
    at: PRIMARY,
    change: (el) => {
      el.style.fontFamily = 'Geist Mono';
    },
    says: [/^primary: letters are Geist Mono, drawn Geist$/],
  },
  {
    what: 'a missing box',
    screen: 'Tasks',
    at: '[data-part="button"]',
    nth: 3,
    change: (el) => el.remove(),
    says: [/^9 boxes are marked button, 10 are drawn/],
  },
  {
    what: 'an extra box of the same name',
    screen: 'Main',
    at: '[data-part="chip"]',
    change: (el) => el.after(el.cloneNode(true)),
    says: [/^2 boxes are marked chip, 1 are drawn/],
  },
  {
    what: 'a thicker line',
    screen: 'Tasks',
    at: COMPOSER,
    change: (el) => {
      el.style.borderWidth = '2px';
    },
    says: [/^composer: line 1 of 4 is 2 px, drawn 1/],
  },
  {
    what: 'a line of another color',
    screen: 'Main',
    at: COMPOSER,
    change: (el) => {
      el.style.borderColor = '#FF6B4A';
    },
    says: [/^composer: line 1 of 4 is #FF6B4A/],
  },
  { what: 'an icon of another color', screen: 'Tasks', at: '[data-icon="house"]', change: paintIcon, says: [/icon/i] },
  {
    what: 'another picture in place of the real one',
    screen: 'Computer',
    at: '[data-picture]',
    change: (el) => {
      el.replaceChildren();
      el.style.background = '#7FF0CB';
    },
    says: [/picture|of its pixels differ/],
  },
  {
    what: 'a page that is half see-through',
    screen: 'Main',
    at: 'body > div',
    change: (el) => {
      el.style.opacity = '0.5';
    },
    says: [/see-through|of its pixels differ/],
  },
  {
    what: 'two boxes in each other’s place',
    screen: 'Tasks',
    at: '[data-part="button"]',
    change: (el) => {
      el.nextElementSibling?.after(el);
    },
    says: [/^button 1: width is /, /^button 2: width is /],
  },
];

/** Most words on a mockup stand in a box that has no name. "Looks like its mockup" holds for them too. */
export const UNNAMED_PLANTS: Plant[] = [
  {
    what: 'the title in another color',
    screen: 'Tasks',
    at: '[data-part="header"] div:text-is("Tasks")',
    change: (el) => {
      el.style.color = '#FF6B4A';
    },
    says: [/Tasks|header/],
  },
  {
    what: 'the title 2 px smaller',
    screen: 'Tasks',
    at: '[data-part="header"] div:text-is("Tasks")',
    change: (el) => {
      el.style.fontSize = '18px';
    },
    says: [/Tasks|header/],
  },
  {
    what: 'two lines of the left bar in each other’s place',
    screen: 'Tasks',
    at: 'a[href="Library.html"]',
    change: (el) => {
      el.nextElementSibling?.after(el);
    },
    says: [/Library|Helpers|sidebar/],
  },
];

/** The same for one part by itself, where 2 px is the most. */
export type PartPlant = Omit<Plant, 'screen' | 'at'> & { part: string; state: string; at?: string };
export const PART_PLANTS: PartPlant[] = [
  {
    what: 'a part that is 3 px wider',
    part: 'Button',
    state: 'plain.rest',
    change: (el) => {
      el.style.width = `${el.getBoundingClientRect().width + 3}px`;
    },
    says: [/^the part itself: width is /],
  },
  {
    what: 'another ground color, 6 of 255 away',
    part: 'Button',
    state: 'plain.rest',
    change: shiftGround,
    says: [/^the part itself: ground is /],
  },
  {
    what: 'a corner that is 2 px bigger',
    part: 'Chip',
    state: 'press.rest',
    change: (el) => {
      el.style.borderRadius = '10px';
    },
    says: [/^the part itself: corners are 10 10 10 10, drawn 8 8 8 8/],
  },
  {
    what: 'a button in it that moved 3 px',
    part: 'Notice',
    state: 'info',
    at: '[data-part="button"]',
    change: (el) => {
      el.style.left = '-3px';
    },
    says: [/^button: left is /],
  },
  {
    what: 'another word',
    part: 'Button',
    state: 'plain.rest',
    change: (el) => {
      el.textContent = 'Exit';
    },
    says: [/missing: Edit$/, /aren't drawn: Exit$/],
  },
  {
    what: 'no ring around what has the focus',
    part: 'Button',
    state: 'plain.focus',
    change: (el) => {
      el.style.boxShadow = 'none';
    },
    says: [/ring|of its pixels differ/],
  },
  {
    what: 'an icon of another color',
    part: 'Button',
    state: 'icon.rest',
    at: 'img',
    change: paintIcon,
    says: [/icon|of its pixels differ/i],
  },
];
