import { brand } from '../../../brand/index.ts';
import type { Chat, ChatMessage, Ref } from '../../../protocol/src/index.ts';
import { agentId, taskId } from '../ids.ts';
import { refOf } from '../items.ts';
import { fileRef } from '../make/files.ts';
import type { LanternWorld } from '../types.ts';
import { type Answers, found, pageOf } from './answers.ts';

/** Everyone has one lasting chat with their own agent, also someone who hasn't said anything yet. */
const mainChat = ({ workspace: { as } }: LanternWorld): Chat => {
  const agent = agentId(as ?? '');
  return { id: `chat_${agent}` as Chat['id'], agentId: agent, kind: 'main', title: brand.name };
};
const messagesOf = (world: LanternWorld, channelId: Chat['id']): readonly ChatMessage[] => {
  found(mainChat(world).id === channelId ? channelId : undefined, `chat ${channelId}`);
  return world.chat;
};

/** What Meera's chat is about, in the order of the screen Chat. Of it a world shows what this person has. */
const AROUND = {
  files: ['venue-comparison', 'march-launch-budget', 'guest-sign-up', 'glasshouse-photos'].map(fileRef),
  people: ['Kiran', 'Anu', 'Rohan Mehta'].map((name) => refOf('contacts/person', name)),
  tasks: ['badges', 'venue', 'photographers'].map(taskId),
};

export const chatAnswers: Answers = {
  'chat.chats': (world) => [mainChat(world)],
  'chat.messages': (world, { channelId, ...ask }) => pageOf(messagesOf(world, channelId), ask),
  'chat.around': (world, { channelId }) => {
    if (messagesOf(world, channelId).length === 0) return { files: [], people: [], tasks: [] };
    const isHere = (ref: Ref): boolean => ref in world.items;
    return {
      files: AROUND.files.filter(isHere),
      people: AROUND.people.filter(isHere),
      tasks: AROUND.tasks.flatMap((id) => world.tasks.find((task) => task.id === id) ?? []),
    };
  },
};
