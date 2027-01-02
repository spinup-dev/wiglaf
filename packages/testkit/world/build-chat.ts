// The march-launch channel and its five messages.
import type { AgentId, Channel, ChatMessage, Helper, Ref, UserId } from '../../../protocol/src/index.ts';
import { arr, obj, section, str } from './story.ts';
import { tueAt } from './time.ts';
import { memberIdOf, helperIdOf } from './build-people.ts';
import { fileRef } from './build-files.ts';
import type { Registry } from './registry.ts';

const PERSON: Record<string, string> = { Meera: 'Meera Nair', Dev: 'Dev Shah', Lina: 'Lina Roy' };

const authorOf = (who: string): ChatMessage['author'] => {
  if (PERSON[who]) return { kind: 'person', id: memberIdOf(PERSON[who] ?? who) as UserId };
  return { kind: 'agent', id: `agent_${who.toLowerCase()}` as AgentId, helperId: helperIdOf(who) as Helper['id'] };
};

export const buildChannels = (helpers: readonly Helper[], reg: Registry): Channel[] => {
  const data = obj(section('channel'));
  const id = 'channel_march_launch' as Channel['id'];
  const helperNames = arr(data.helpers).map((h) => str(h));
  const channel: Channel = {
    id,
    name: str(data.name, 'march-launch'),
    purpose: 'The March 14 launch: venue, menu, guests and the website',
    who: 'people',
    instructions: str(data.howToWork),
    guests: false,
    speaks: 'when_useful',
    people: ['Meera Nair', 'Dev Shah', 'Lina Roy'].map((name) => ({
      id: memberIdOf(name) as UserId,
      name: name.split(' ')[0] ?? name,
    })),
    helpers: helpers.filter((h) => helperNames.includes(h.name)),
    files: ['venue-comparison', 'march-launch-budget', 'guest-sign-up'].map(fileRef) as Ref[],
    unread: 0,
    updatedAt: tueAt('09:09'),
  };
  reg.ref('channels', 'channel', id, channel);
  return [channel];
};

export const buildMessages = (reg: Registry): ChatMessage[] =>
  arr(obj(section('channel')).messages).map((row, i) => {
    const [who = 'Meera', time = '09:00', text = ''] = row as string[];
    const message: ChatMessage = {
      id: `msg_${String(i + 1).padStart(2, '0')}` as ChatMessage['id'],
      author: authorOf(who),
      parts: [{ kind: 'text', text }],
      state: 'complete',
      at: tueAt(time),
    };
    reg.ref('channels', 'message', message.id, message);
    return message;
  });
