// API-9 An upload is checked before it's kept.
import { describe, expect, it } from 'vitest';
import { ERROR_STATUS } from '../../../packages/protocol/src/index.ts';
import type { Answer } from './http.ts';
import { LANTERN, NORTHGATE, NOWHERE, PEOPLE } from './people.ts';
import { codeOf, fileOf, hashOf, IN_LANTERN, PNG } from './routes.ts';
import { type Api, openApi } from './world.ts';

const MB = 1024 * 1024;
const PDF = Buffer.from('%PDF-1.7\n%âãÏÓ\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n', 'latin1');
const send = (api: Api, ...[name, type, body]: Parameters<typeof fileOf>): Promise<Answer> =>
  api.ask('POST', `${IN_LANTERN}/uploads`, fileOf(name, type, body));
const sendTo = (api: Api, ws: string): Promise<Answer> =>
  api.ask('POST', `/api/v1/workspaces/${ws}/uploads`, fileOf('logo.png', 'image/png', PNG));
const isRefused = (answer: Answer, status: number): void => {
  expect(answer.status).toBe(status);
  expect(Object.keys(ERROR_STATUS)).toContain(codeOf(answer));
};
/** Goes on for as long as somebody reads, up to far more than anyone should. */
const endless = async function* (most = 300 * MB): AsyncGenerator<Uint8Array> {
  const piece = new Uint8Array(64 * 1024);
  for (let sent = 0; sent < most; sent += piece.length) yield piece;
};

describe('API-9 an honest upload', () => {
  const HONEST: [string, string, Uint8Array][] = [
    ['logo.png', 'image/png', PNG],
    ['बजट 2027.pdf', 'application/pdf', PDF],
    ['notes.txt', 'text/plain; charset=utf-8', Buffer.from('Badges for 120 people')],
    ['guests.csv', 'text/csv', Buffer.from('name,city\nKiran,Pune\n')],
    ['plan.fig', 'application/octet-stream', Uint8Array.from([1, 2, 3, 4])],
  ];
  it.each(HONEST)(
    '%s is kept whole, under the name it came with, for the one who sent it',
    async (name, type, body) => {
      const api = await openApi();
      const answer = await send(api, name, type, body);
      expect([answer.status, answer.json]).toEqual([
        201,
        { ref: 'item://library/file/file-1', name, type: expect.any(String), bytes: body.length },
      ]);
      expect(api.files.kept).toEqual([
        { ws: LANTERN, by: PEOPLE.meera.id, name, mime: expect.any(String), hash: hashOf(body), bytes: body.length },
      ]);
    },
  );

  it('30 MB go in', async () => {
    const api = await openApi();
    const answer = await send(api, 'film.bin', 'application/octet-stream', new Uint8Array(30_000_000));
    expect([answer.status, api.files.kept[0]?.bytes]).toEqual([201, 30_000_000]);
  });
});

describe('API-9 too big', () => {
  it('one byte over 30 MB gives 413, and nothing is kept', async () => {
    const api = await openApi();
    isRefused(await send(api, 'film.bin', 'application/octet-stream', new Uint8Array(30 * MB + 1)), 413);
    expect(api.files.kept).toEqual([]);
  });

  it('the same without saying how long it is', async () => {
    const api = await openApi();
    isRefused(await send(api, 'film.bin', 'application/octet-stream', endless(31 * MB)), 413);
    expect(api.files.kept).toEqual([]);
  });

  it('a stream that never ends gives 413 soon after 30 MB, and nothing is kept', async () => {
    const api = await openApi();
    isRefused(await send(api, 'film.bin', 'application/octet-stream', endless()), 413);
    expect(api.files.kept).toEqual([]);
    expect(api.line.taken()).toBeLessThan(45 * MB);
  });
});

describe('API-9 a wrong type in the name', () => {
  it.each([
    ['holiday.png', 'text/html'],
    ['invoice.pdf', 'application/x-msdownload'],
    ['run.html', 'image/png'],
  ])('%s sent as %s gives 415, and nothing is kept', async (name, type) => {
    const api = await openApi();
    isRefused(await send(api, name, type, Buffer.from('<script>alert(1)</script>')), 415);
    expect(api.files.kept).toEqual([]);
  });

  it('a page that calls itself a picture, in its name and its type, never comes out as a picture', async () => {
    const api = await openApi();
    const answer = await send(api, 'holiday.png', 'image/png', Buffer.from('<!doctype html><script>alert(1)</script>'));
    if (answer.status === 415) return expect(api.files.kept).toEqual([]);
    expect(answer.status).toBe(201);
    expect((answer.json as { type: string }).type).not.toMatch(/^image\//);
    expect(api.files.kept[0]?.mime).not.toMatch(/^image\//);
  });

  it('without a name, or with one that cannot be read, it gives 400', async () => {
    const api = await openApi();
    for (const headers of [{}, { 'x-file-name': '' }, { 'x-file-name': '%E0%A4%A' }]) {
      const sent = { headers: { 'content-type': 'image/png', ...headers } as Record<string, string>, body: PNG };
      isRefused(await api.ask('POST', `${IN_LANTERN}/uploads`, sent), 400);
    }
    expect(api.files.kept).toEqual([]);
  });
});

describe("API-9 a second workspace's id", () => {
  it('is refused as if it were not there, before the file is read, and nothing is kept anywhere', async () => {
    const api = await openApi();
    const file = fileOf('logo.png', 'image/png', endless());
    const theirs = await api.ask('POST', `/api/v1/workspaces/${NORTHGATE}/uploads`, { as: 'kiran', ...file });
    isRefused(theirs, 404);
    const nobodys = await sendTo(api, NOWHERE);
    expect([nobodys.status, nobodys.text]).toEqual([theirs.status, theirs.text]);
    expect(api.files.kept).toEqual([]);
    expect(api.line.taken()).toBeLessThan(15 * MB);
  });

  it('keeps the files of someone who is in both apart', async () => {
    const api = await openApi();
    await sendTo(api, NORTHGATE);
    await sendTo(api, LANTERN);
    expect(api.files.kept.map(({ ws }) => ws)).toEqual([NORTHGATE, LANTERN]);
  });

  it('a guest without a right to it here is refused too', async () => {
    const api = await openApi();
    const answer = await api.ask('POST', `${IN_LANTERN}/uploads`, { as: 'lina', ...fileOf('a.png', 'image/png', PNG) });
    isRefused(answer, 403);
    expect(api.files.kept).toEqual([]);
  });
});
