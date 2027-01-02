// Fault in packages/testkit/world/query (no answer to chat.chats and chat.messages) and make/channels.ts (makeChat).
// Rules: the world's README ("any command that only looks") and its doors in tests/packets/F16/built.ts ("Throws on
// non-read or unknown commands"). `world.chat` holds the chat, and no command gives it. MessagePart in
// contracts/protocol/work.ts has 'did' for "Read 2 emails, checked the budget", 40s, which the story and the screens
// Chat and Main have, and the world leaves out.
import { describe, expect, it } from 'vitest';
import { ask, worldAt } from './ask.ts';

describe('the lasting chat', () => {
  it('can be found and read by Meera', () => {
    const world = worldAt('09:10', 'Meera');
    const main = ask(world, 'chat.chats', {}).find(({ kind }) => kind === 'main');
    if (!main) throw new Error('Meera has no lasting chat');
    expect(ask(world, 'chat.messages', { channelId: main.id }).rows).toEqual(world.chat);
  });

  it('says what was done, and how long it took', () => {
    const did = worldAt('09:10', 'Meera').chat.flatMap(({ parts }) => parts.filter(({ kind }) => kind === 'did'));
    expect(did).toEqual([
      { kind: 'did', line: 'Read 3 quotes and 3 websites', seconds: 130 },
      { kind: 'did', line: 'Read 2 emails, checked the budget', seconds: 40 },
    ]);
  });
});
