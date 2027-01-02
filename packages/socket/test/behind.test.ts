// What the tests of the packet leave open about a device that is behind: far behind, in the wrong place, or with a large text to read.
import { expect, it } from 'vitest';
import { KB, MESSAGE, Stage, stall, TO, update } from './stage.ts';

it('reads the screen again once when a device that stopped reading is too far behind, and goes on from there', async () => {
  const stage = new Stage();
  const wire = await stage.resumed();
  stall(stage, wire);
  stage.happens(501);
  wire.heard.length = 0;
  wire.readsAll();
  await stage.passes(250);
  expect(wire.types()).toEqual(['reload_needed', 'message_snapshot']);
  stage.happens();
  expect(wire.heard.at(-1)).toMatchObject({ seq: 502 });
  // A client takes the seq of hello for its place after a reload. That's far back by now, and was read again already.
  await wire.says({ type: 'resume', lastSeq: 0 });
  expect(wire.types().slice(3)).toEqual(['task_updated', 'message_snapshot', 'replay_done']);
  expect(wire.heard.at(-1)).toMatchObject({ seq: 502 });
});

it('starts again for a device that names a place which never was', async () => {
  const stage = new Stage();
  stage.happens(3);
  const wire = await stage.resumed(40);
  stage.happens();
  expect(wire.types()).toEqual(['hello', 'reload_needed', 'replay_done', 'task_updated']);
});

it('shows a finished text as finished, also when the actor still has it among the ones being written', async () => {
  const stage = new Stage();
  stage.writes('Three places');
  stage.happens(1, { type: 'message_completed', messageId: MESSAGE });
  expect((await stage.resumed(0)).types()).toEqual(['hello', 'message_completed', 'replay_done']);
});

it('gives a large snapshot once to a device that takes a while to read it', async () => {
  const stage = new Stage();
  stage.writes('x'.repeat(300 * KB));
  const wire = await stage.open();
  wire.isReading = false;
  await wire.says({ type: 'resume', lastSeq: 0 });
  for (let n = 0; n < 20; n += 1) {
    stage.writes('more ');
    await stage.passes(250);
  }
  expect(wire.types().filter((type) => type === 'message_snapshot')).toHaveLength(1);
  expect(wire.types().filter((type) => type === 'token_delta')).toHaveLength(20);
});

it('keeps what cannot be told again for a device that is behind, and sends it back for more when that is too much', async () => {
  const stage = new Stage();
  const wire = await stage.resumed();
  stall(stage, wire);
  stage.door.tell(TO, update(10));
  wire.heard.length = 0;
  wire.readsAll();
  await stage.passes(250);
  expect(wire.types()).toEqual(['message_snapshot', 'doc_update']);
  stall(stage, wire);
  stage.door.tell(TO, update(64 * KB));
  expect(wire.closed?.code).toBe(1013);
});
