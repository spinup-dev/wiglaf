import { brand } from '../../../brand/index.ts';
import type { Artifact, Channel, ChatMessage, Helper, Millis, UserId } from '../../../protocol/src/index.ts';
import { hasCome, momentOf } from '../clock.ts';
import { helperId, MARCH_LAUNCH, MEERA_CHAT, userId } from '../ids.ts';
import type { Story } from '../story.ts';
import { fileRef } from './files.ts';

type Said = { id: string; who: string; time: string; text: string };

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
/** Meera's own chat. The story writes a card as "the card: Send this email to 3 people?". */
export const makeChat = ({ chat, channel, approval }: Story, at: Millis): ChatMessage[] =>
  chat.days
    .flatMap(({ day, lines }) => lines.map(([time, who, text]) => ({ time: `${day}T${time}`, who, text })))
    .filter(({ time }) => hasCome(at, time))
    .map((said, i) => {
      const message = makeMessage({ id: `message_chat_${i + 1}`, ...said }, channel.people, MEERA_CHAT);
      if (!said.text.startsWith(CARD)) return message;
      if (said.text !== `${CARD}${approval.title}`) throw new Error(`Nobody here knows ${said.text}`);
      return { ...message, parts: [{ kind: 'approval', approvalId: 'approval_badges' as ApprovalPart['approvalId'] }] };
    });
type ApprovalPart = Extract<ChatMessage['parts'][number], { kind: 'approval' }>;

const keyOf = (story: Story, title: string): string => {
  const key = Object.keys(story.files).find((k) => (story.files[k]?.title ?? story.budget.file.title) === title);
  if (!key) throw new Error(`The story has no file called "${title}"`);
  return key;
};

const named = (names: readonly string[]): { id: UserId; name: string }[] =>
  names.map((name) => ({ id: userId(name), name }));

export const makeChannels = (
  story: Story,
  at: Millis,
  helpers: readonly Helper[],
  files: readonly Artifact[],
): Channel[] => {
  const { channel, channels } = story;
  const here = new Set(files.map((file) => file.title));
  const last = makeMessages(story, at).at(-1);
  return [
    {
      id: MARCH_LAUNCH,
      name: channel.name,
      purpose: story.launch.title,
      who: 'people',
      instructions: channel.howToWork,
      guests: false,
      speaks: 'mentioned',
      people: named(channel.people),
      helpers: helpers.filter((helper) => channel.helpers.includes(helper.name)),
      files: channel.files.filter((title) => here.has(title)).map((title) => fileRef(keyOf(story, title))),
      unread: 0,
      updatedAt: last?.at ?? momentOf('2027-01-04'),
    },
    {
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
    },
  ];
};
