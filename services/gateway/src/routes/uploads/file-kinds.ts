// What a file really is. Its own bytes decide, and its name and its type may only agree with them.

type Family = 'picture' | 'film_or_sound' | 'pdf' | 'office' | 'old_office' | 'zip' | 'page' | 'drawing' | 'text';
interface Kind {
  readonly mime: string;
  readonly family: Family;
  readonly endings: readonly string[];
  /** What programs also call it. A browser on Windows says Excel for a list with commas. */
  readonly also?: readonly string[];
}
const OFFICE = 'application/vnd.openxmlformats-officedocument';
const KINDS: readonly Kind[] = [
  { mime: 'image/png', family: 'picture', endings: ['png'] },
  { mime: 'image/jpeg', family: 'picture', endings: ['jpg', 'jpeg'], also: ['image/jpg'] },
  { mime: 'image/gif', family: 'picture', endings: ['gif'] },
  { mime: 'image/webp', family: 'picture', endings: ['webp'] },
  { mime: 'image/heic', family: 'picture', endings: ['heic', 'heif'], also: ['image/heif'] },
  { mime: 'image/avif', family: 'picture', endings: ['avif'] },
  { mime: 'video/mp4', family: 'film_or_sound', endings: ['mp4', 'm4v'] },
  { mime: 'video/quicktime', family: 'film_or_sound', endings: ['mov'] },
  { mime: 'video/webm', family: 'film_or_sound', endings: ['webm'], also: ['audio/webm'] },
  { mime: 'audio/mp4', family: 'film_or_sound', endings: ['m4a'], also: ['audio/x-m4a'] },
  { mime: 'audio/wav', family: 'film_or_sound', endings: ['wav'], also: ['audio/x-wav', 'audio/wave'] },
  { mime: 'audio/ogg', family: 'film_or_sound', endings: ['ogg', 'oga', 'opus'] },
  { mime: 'audio/flac', family: 'film_or_sound', endings: ['flac'] },
  { mime: 'application/pdf', family: 'pdf', endings: ['pdf'] },
  { mime: `${OFFICE}.wordprocessingml.document`, family: 'office', endings: ['docx'] },
  { mime: `${OFFICE}.spreadsheetml.sheet`, family: 'office', endings: ['xlsx'] },
  { mime: `${OFFICE}.presentationml.presentation`, family: 'office', endings: ['pptx'] },
  { mime: 'application/msword', family: 'old_office', endings: ['doc'] },
  { mime: 'application/vnd.ms-excel', family: 'old_office', endings: ['xls'] },
  { mime: 'application/vnd.ms-powerpoint', family: 'old_office', endings: ['ppt'] },
  { mime: 'application/zip', family: 'zip', endings: ['zip'], also: ['application/x-zip-compressed'] },
  { mime: 'text/html', family: 'page', endings: ['html', 'htm'], also: ['application/xhtml+xml'] },
  { mime: 'image/svg+xml', family: 'drawing', endings: ['svg'] },
  {
    ...{ mime: 'text/csv', family: 'text', endings: ['csv'] },
    also: ['application/csv', 'application/vnd.ms-excel', 'text/comma-separated-values'],
  },
  { mime: 'text/markdown', family: 'text', endings: ['md', 'markdown'], also: ['text/x-markdown'] },
  { mime: 'application/json', family: 'text', endings: ['json'] },
  { mime: 'text/plain', family: 'text', endings: ['txt', 'log'] },
];
const UNKNOWN = 'application/octet-stream';

/** What a file of each kind begins with, as hex from the given byte on. */
const BEGINNINGS: readonly { mime: string; at?: number; hex: string }[] = [
  { mime: 'image/png', hex: '89504e470d0a1a0a' },
  { mime: 'image/jpeg', hex: 'ffd8ff' },
  { mime: 'image/gif', hex: '47494638' },
  { mime: 'image/webp', at: 8, hex: '57454250' },
  { mime: 'audio/wav', at: 8, hex: '57415645' },
  { mime: 'image/heic', at: 4, hex: '6674797068656963' },
  { mime: 'image/heic', at: 4, hex: '6674797068656978' },
  { mime: 'image/heic', at: 4, hex: '667479706d696631' },
  { mime: 'image/avif', at: 4, hex: '6674797061766966' },
  { mime: 'video/quicktime', at: 4, hex: '6674797071742020' },
  { mime: 'audio/mp4', at: 4, hex: '667479704d344120' },
  { mime: 'video/mp4', at: 4, hex: '66747970' },
  { mime: 'video/webm', hex: '1a45dfa3' },
  { mime: 'audio/ogg', hex: '4f676753' },
  { mime: 'audio/flac', hex: '664c6143' },
  { mime: 'application/pdf', hex: '255044462d' },
  { mime: 'application/msword', hex: 'd0cf11e0a1b11ae1' },
  { mime: 'application/zip', hex: '504b0304' },
  { mime: 'application/zip', hex: '504b0506' },
];
const LONGEST_BEGINNING = 32;
const UTF16 = /^(fffe|feff)/;
/** Below a space, text has only tabs, line ends, form feeds and the sign that starts a color in a terminal. */
const IN_TEXT = new Set([0x09, 0x0a, 0x0c, 0x0d, 0x1b]);

const isText = (body: Uint8Array): boolean => {
  for (const byte of body) if (byte < 0x20 && !IN_TEXT.has(byte)) return false;
  return true;
};
/** Behind the lines that may stand before a drawing: what XML it is, remarks, and its kind. */
const DRAWING = /^(?:\uFEFF|\s|<\?xml[^>]*>|<!--[\s\S]*?-->|<!doctype svg[^>]*>)*<svg[\s>]/i;
const DRAWING_WITHIN = 4096;
const isDrawing = (body: Uint8Array): boolean =>
  DRAWING.test(new TextDecoder().decode(body.subarray(0, DRAWING_WITHIN)));

const byMime = (mime: string): Kind | undefined => KINDS.find((kind) => kind.mime === mime);
const beginningOf = (body: Uint8Array): Kind | undefined => {
  const start = Buffer.from(body.subarray(0, LONGEST_BEGINNING)).toString('hex');
  const found = BEGINNINGS.find(({ hex, at = 0 }) => start.startsWith(hex, at * 2));
  return found && byMime(found.mime);
};

/** Which families these bytes can belong to. Text is also what a page and a drawing are made of. */
const familiesOf = (body: Uint8Array, begins: Kind | undefined): readonly Family[] => {
  if (begins?.family === 'zip') return ['zip', 'office'];
  if (begins) return [begins.family];
  const isWords = UTF16.test(Buffer.from(body.subarray(0, 2)).toString('hex')) || isText(body);
  if (!isWords) return [];
  return isDrawing(body) ? ['text', 'page', 'drawing'] : ['text', 'page'];
};

const endingOf = (name: string): string => /\.([^.]+)$/.exec(name)?.[1]?.toLowerCase() ?? '';
const isCalled = ({ mime, also = [] }: Kind, type: string): boolean => mime === type || also.includes(type);

/** The type under which a file is kept, or null when its name or its type says what its bytes are not. */
export const typeOf = (name: string, type: string, body: Uint8Array): string | null => {
  const said = type.split(';')[0]?.trim().toLowerCase() ?? '';
  const named = KINDS.find(({ endings }) => endings.includes(endingOf(name)));
  const typed = named && isCalled(named, said) ? named : KINDS.find((kind) => isCalled(kind, said));
  const begins = beginningOf(body);
  const families = familiesOf(body, begins);
  const claims = [named, typed].filter((kind) => kind !== undefined);
  if (!claims.every(({ family }) => families.includes(family))) return null;
  // Letters, sheets and slides begin alike, so there the name says which one it is. All others say it themselves.
  const isToldByName = !begins || begins.family === 'zip' || begins.family === 'old_office';
  if (!isToldByName) return begins.mime;
  if (claims[0]) return claims[0].mime;
  if (begins?.family === 'zip') return begins.mime;
  return families.includes('text') ? 'text/plain' : UNKNOWN;
};
