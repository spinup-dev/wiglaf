import type { MenuItem } from './menu.tsx';

/** An icon that a mail service could give out. */
export const SAMPLE_ICON =
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSI+PHBhdGggZmlsbD0iI0Q5NDMyRiIgZD0ibTIgOC4wMTFsOC4yNDMgNS45NTRjMS4xMzIuNzUxIDIuMzgyLjc1MSAzLjUxNCAwTDIyIDguMDExVjE3Yy0uMDIyLjY3LS4yMTIgMS4yOTgtLjYyNSAxLjgzM2MtLjU3OS43NDktMS40NDIgMS4xMzYtMi4zNzUgMS4xNjdINWMtMS43MDgtLjA1Ny0yLjk0My0xLjI5Mi0zLTNabTE5LjcyMi0yLjI2N2wtOS4xMzYgNi42YTEuMDQgMS4wNCAwIDAgMS0xLjE3MiAwbC05LjEzNy02LjZDMi44NzQgNC42NCAzLjcyMyA0LjA0MiA1IDRoMTRjMS4yNzYuMDQyIDIuMTI1LjY0IDIuNzIyIDEuNzQ0Ii8+PC9zdmc+';
/** A photo somebody sent. */
export const SAMPLE_PHOTO =
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNjgiIGhlaWdodD0iMTEyIiBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJ4TWlkWU1pZCBzbGljZSIgdmlld0JveD0iMCAwIDMyMCAxODAiPjxkZWZzPjxsaW5lYXJHcmFkaWVudCBpZD0icSIgeDE9IjAiIHkxPSIwIiB4Mj0iMCIgeTI9IjEiPjxzdG9wIG9mZnNldD0iMCIgc3RvcC1jb2xvcj0iIzIwMzg2QiIvPjxzdG9wIG9mZnNldD0iLjciIHN0b3AtY29sb3I9IiNDOTdCNkIiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiNGNEIxODMiLz48L2xpbmVhckdyYWRpZW50PjxsaW5lYXJHcmFkaWVudCBpZD0ibCIgeDE9IjAiIHkxPSIwIiB4Mj0iMCIgeTI9IjEiPjxzdG9wIG9mZnNldD0iMCIgc3RvcC1jb2xvcj0iI0ZGRTlCMCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iI0ZGQjg0RCIvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjxyZWN0IHdpZHRoPSIzMjAiIGhlaWdodD0iMTgwIiBmaWxsPSJ1cmwoI3EpIi8+PHBhdGggZD0iTTAgMTI4cTYwLTI2IDEzMC04dDE5MC0xMHY3MEgweiIgZmlsbD0iIzJCM0E0RSIvPjxwYXRoIGQ9Ik02MiAxNDBWOTJsOTgtNDYgOTggNDZ2NDh6IiBmaWxsPSJ1cmwoI2wpIi8+PGcgc3Ryb2tlPSIjM0EyRjJBIiBzdHJva2Utd2lkdGg9IjIuNCIgZmlsbD0ibm9uZSI+PHBhdGggZD0iTTYyIDE0MFY5Mmw5OC00NiA5OCA0NnY0OHoiLz48cGF0aCBkPSJNMTYwIDQ2djk0TTk1IDc3djYzTTEyNyA2MnY3OE0xOTMgNjJ2NzhNMjI1IDc3djYzTTYyIDkyaDE5Nk02MiAxMTZoMTk2Ii8+PC9nPjxyZWN0IHg9IjE0NiIgeT0iMTA4IiB3aWR0aD0iMjgiIGhlaWdodD0iMzIiIGZpbGw9IiM3QTRBMjIiLz48cmVjdCB5PSIxNDAiIHdpZHRoPSIzMjAiIGhlaWdodD0iNDAiIGZpbGw9IiMxODI2MUYiLz48cGF0aCBkPSJNNjIgMTQ2aDE5NmwyMiAzNEg0MHoiIGZpbGw9IiNGRkM3NjYiIG9wYWNpdHk9Ii4yOCIvPjxnIGZpbGw9IiMxMzIwMTkiPjxjaXJjbGUgY3g9IjM2IiBjeT0iMTMyIiByPSIyMiIvPjxjaXJjbGUgY3g9IjE2IiBjeT0iMTQwIiByPSIyMCIvPjxjaXJjbGUgY3g9IjI5MCIgY3k9IjEzMCIgcj0iMjQiLz48Y2lyY2xlIGN4PSIzMTIiIGN5PSIxNDIiIHI9IjE4Ii8+PC9nPjxnIGZpbGw9IiNGRkU2QTgiPjxjaXJjbGUgY3g9Ijg0IiBjeT0iMTAwIiByPSIyLjQiLz48Y2lyY2xlIGN4PSIxMTIiIGN5PSIxMDQiIHI9IjIuNCIvPjxjaXJjbGUgY3g9IjE0MiIgY3k9IjEwMCIgcj0iMi40Ii8+PGNpcmNsZSBjeD0iMTc4IiBjeT0iMTAwIiByPSIyLjQiLz48Y2lyY2xlIGN4PSIyMDgiIGN5PSIxMDQiIHI9IjIuNCIvPjxjaXJjbGUgY3g9IjIzOCIgY3k9IjEwMCIgcj0iMi40Ii8+PC9nPjwvc3ZnPg==';
export const MENU: readonly MenuItem[] = [
  { label: 'Rename', icon: 'pencil' },
  { label: 'Share', icon: 'share' },
  { label: 'Make a copy', icon: 'copy' },
  { label: 'Delete', icon: 'trash', bad: true },
];

/** What the movements say while they are shown. Made up, like all data of a drawing. */
export const COPY = {
  save: 'Save',
  show: 'Show tasks as',
  tell: 'Tell me when a task is done',
  florist: 'Pay the florist',
  vegetarian: 'Vegetarian',
  noNuts: 'No nuts',
  more: 'More',
  moreFor: 'More for this file',
  said: 'What was said',
  share: 'Share',
  email: 'Your email',
  cutShort: 'The part after the @ isn’t complete',
  goOn: 'Continue',
} as const;
