import { brand } from '../../../brand/index.ts';
import type { Artifact, Channel, ChatMessage, Helper, Millis, UserId } from '../../../protocol/src/index.ts';
import { hasCome, momentOf, secondsOf } from '../clock.ts';
import { helperId, MARCH_LAUNCH, MEERA_CHAT, userId } from '../ids.ts';
import type { Story } from '../story.ts';
import { MEERA, type Owned } from '../whose.ts';
import { refOfFile } from './files.ts';

type Said = { id: string; who: string; time: string; text: string };
type Part = ChatMessage['parts'][number];

/** "Quill, for Lina" is a helper who answers one person. */
const makeAuthor = (who: string, people: readonly string[], agent: Channel['id']): ChatMessage['author'] => {
  const [name = who, asker] = who.split(', for ');
  if (people.includes(name)) return { kind: 'person', id: userId(name) };
  return {
    kind: 'agent',
    id: agent,
    ...(name === brand.name ? {} : { helperId: helperId(name) }),
    ...(asker ? { for: userId(asker) } : {}),
  };
};

const makeMessage = ({ id, who, time, text }: Said, people: readonly string[], agent: Channel['id']): ChatMessage => ({
  id: id as ChatMessage['id'],
  author: makeAuthor(who, people, agent),
  parts: [{ kind: 'text', text }],
  state: 'complete',
  at: momentOf(time),
});

export const makeMessages = ({ channel }: Story, at: Millis): ChatMessage[] =>
  channel.messages
    .filter(([, time]) => hasCome(at, time))
    .map(([who, time, text], i) => {
      const id = `message_march_launch_${i + 1}`;
      const message = makeMessage({ id, who, time, text }, channel.people, MARCH_LAUNCH);
      const { mark, by, on } = channel.votes;
      return on === `${who.split(',')[0]} ${time}`
        ? { ...message, reactions: [{ mark, by: by.map(userId) }] }
        : message;
    });

const CARD = 'the card: ';
/** The story writes a card as "the card: Send this email to 3 people?". */
const partOf = (text: string, { approval }: Story): Part => {
  if (!text.startsWith(CARD)) return { kind: 'text', text };
  if (text !== `${CARD}${approval.title}`) throw new Error(`Nobody here knows ${text}`);
  return { kind: 'approval', approvalId: 'approval_badges' as Extract<Part, { kind: 'approval' }>['approvalId'] };
};

/** Meera's own chat. What was done on a day stands over the first answer of that day, as on the screen Chat. */
export const makeChat = (story: Story, at: Millis): ChatMessage[] => {
  const { people } = story.channel;
  return story.chat.days
    .flatMap(({ day, lines, did: [line, lasted] }) => {
      const answer = lines.findIndex(([, who]) => !people.includes(who));
      const did: Part = { kind: 'did', line, seconds: secondsOf(lasted) };
      return lines.map(([time, who, text], i) => ({
        said: { time: `${day}T${time}`, who, text },
        parts: [...(i === answer ? [did] : []), partOf(text, story)],
      }));
    })
    .filter(({ said }) => hasCome(at, said.time))
    .map(({ said, parts }, i) => ({
      ...makeMessage({ id: `message_chat_${i + 1}`, ...said }, people, MEERA_CHAT),
      parts,
    }));
};

const named = (names: readonly string[]): { id: UserId; name: string }[] =>
  names.map((name) => ({ id: userId(name), name }));

export const makeChannels = (
  story: Story,
  at: Millis,
  helpers: readonly Helper[],
  files: readonly Owned<Artifact>[],
): Owned<Channel>[] => {
  const { channel, channels } = story;
  const shared = files.filter(({ whose }) => whose === channel.people).map(({ it }) => it);
  const last = makeMessages(story, at).at(-1);
  const march: Channel = {
    id: MARCH_LAUNCH,
    name: channel.name,
    purpose: story.launch.title,
    who: 'people',
    instructions: channel.howToWork,
    guests: false,
    speaks: 'mentioned',
    people: named(channel.people),
    helpers: helpers.filter((helper) => channel.helpers.includes(helper.name)),
    files: channel.files.flatMap((title) => shared.find((file) => file.title === title) ?? []).map(refOfFile),
    unread: 0,
    updatedAt: last?.at ?? momentOf('2027-01-04'),
  };
  const vendors: Channel = {
    id: 'agent_vendors' as Channel['id'],
    name: 'vendors',
    purpose: '',
    who: 'people',
    instructions: '',
    guests: true,
    speaks: 'mentioned',
    people: named(['Meera']),
    helpers: [],
    files: [],
    unread: 0,
    updatedAt: momentOf(channels.vendors.quietSince === 'Monday' ? '2027-01-04' : channels.vendors.quietSince),
  };
  return [
    { whose: channel.people, it: march },
    { whose: MEERA, it: vendors },
  ];
};
