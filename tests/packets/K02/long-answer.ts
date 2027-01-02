// One long answer, as a model writes it, in pieces that end anywhere.
// Between the pieces other things happen in the same agent.
import type { TaskId } from '../../../packages/protocol/src/index.ts';
import type { Actor } from './actor.ts';

const PARAGRAPH = [
  'I looked at **three places** for the gala on 14 March, and each of them has room for 120.\n\n',
  '1. *Glasshouse*, ₹4,80,000 with dinner. "Held until Friday", they say.\n',
  '2. *Harbour Hall*, ₹3,95,000. No parking 🚗, but the ferry stops outside ⛴️.\n',
  '3. *गुलमोहर बाग़*, ₹3,10,000. बारिश हुई तो तंबू लगेगा ☔.\n\n',
  'The the ferry ferry is not a mistake: two two words can be the same. \\n is two letters here,\u2028and that was a line of its own.\n\n',
].join('');
const LENGTHS = [1, 7, 3, 12, 2, 5, 19, 4, 1, 1, 8];

const piecesOf = (text: string): string[] => {
  const pieces: string[] = [];
  for (let at = 0, n = 0; at < text.length; n += 1) {
    const length = LENGTHS[n % LENGTHS.length] ?? 1;
    pieces.push(text.slice(at, at + length));
    at += length;
  }
  return pieces;
};
/** Some end in the middle of an emoji. JSON writes such a half as "\\ud83d", so it travels. */
export const ANSWER_PIECES: readonly string[] = piecesOf(
  Array.from({ length: 4 }, (_, i) => `## Part ${i + 1}\n\n${PARAGRAPH}`).join(''),
);

/** Writes piece `n`. After the last one it starts over. Now and then something else happens too. */
export const writePiece = (actor: Actor, n: number): void => {
  const at = Math.floor(n);
  actor.writes(ANSWER_PIECES[at % ANSWER_PIECES.length] ?? '');
  if (at % 11 === 4) actor.thinks('Is the ferry late on a Sunday? ');
  if (at % 17 === 3) actor.happens({ type: 'task_updated', taskId: `task-${at}` as TaskId, status: 'working' });
};
