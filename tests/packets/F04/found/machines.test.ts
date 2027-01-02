// Computers, browsers and taking control, through the fakes. KIT-5 and SBX-4: the fake passes every case of contracts/suites.md.
import { expect, it } from 'vitest';
import type { BrowserDriver, Lease, SandboxDriver } from '../../../../contracts/protocol/compute.ts';
import type { ActorKey } from '../../../../contracts/protocol/ids.ts';
import type { Control, Hands, Pictures } from '../../../../contracts/protocol/services.ts';
import { AGENT, bytes, fake, HAND, LANTERN, LINA, MEERA } from './kit.ts';

const MINE: ActorKey = ['agent', LANTERN, AGENT];
const LIMITS = { timeoutMs: 1000, idempotencyKey: 'key-1' };
const spec = { handId: HAND, workspaceId: LANTERN, agentId: AGENT, tier: 2 as const, egress: [] };

const machine = async (): Promise<{ driver: SandboxDriver; lease: Lease }> => {
  const driver = fake<SandboxDriver>('SandboxDriver');
  const made = await driver.provision(spec);
  if (!made.ok) throw new Error('The machine must start');
  const lease = { handId: HAND, epoch: 1, externalId: made.value.externalId };
  await driver.start(lease);
  return { driver, lease };
};
const taken = async (): Promise<{ hands: Hands; lease: Lease }> => {
  const hands = fake<Hands>('Hands');
  const lease = await hands.take({ kind: 'sandbox_t2', by: MINE });
  if (!lease.ok) throw new Error('The hand must be there');
  return { hands, lease: lease.value };
};

// RUN-5, SBX-8 and Lease in compute.ts: "A helper with an old one is refused, so two can't drive one computer".
it('does not hand a computer over on an old lease', async () => {
  const { hands, lease } = await taken();
  expect((await hands.handOver(lease, MINE)).ok).toBe(true);
  expect(await hands.handOver(lease, MINE)).toMatchObject({ ok: false, error: { code: 'STALE_LEASE' } });
});

// SB-32, BR-28 and STALE_LEASE in errors.ts. NOT_FOUND tells the helper that its computer is gone.
it('says STALE_LEASE for an old lease', async () => {
  const { hands, lease } = await taken();
  await hands.handOver(lease, MINE);
  expect(await hands.used(lease)).toMatchObject({ ok: false, error: { code: 'STALE_LEASE' } });
});

// SB-29: after destroy every other call gives NOT_FOUND. INV-1: the next one is a new machine. again() makes the old one anew, empty and running.
it('does not find a computer again that was destroyed', async () => {
  const { hands, lease } = await taken();
  await hands.destroy(lease.handId);
  expect(await hands.again(lease.handId, MINE)).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
});

// INV-9 and the table of section 8: level 3 is Windows or a graphics card. The fake answers 0, no machine at all.
it('picks level 3 for Windows and for a graphics card', () => {
  const need = { keepsFiles: false, network: false, repo: false };
  const hands = fake<Hands>('Hands');
  expect([hands.pickTier({ ...need, windows: true }), hands.pickTier({ ...need, graphics: true })]).toEqual([3, 3]);
});

// SBX-8 and SB-32. Hands.handOver() gives epoch 2, and this machine knows epoch 1 for ever: it refuses the new helper and serves the old one.
it('serves the new lease after a handover, and refuses the old one', async () => {
  const { driver, lease } = await machine();
  const next = { ...lease, epoch: 2 };
  expect(await driver.exec(next, 'echo new', LIMITS)).toMatchObject({ ok: true });
  expect(await driver.write(lease, 'notes.txt', bytes('old'))).toMatchObject({
    ok: false,
    error: { code: 'STALE_LEASE' },
  });
});

// SB-32: "on every call, and nothing happens". destroy() looks at no number and takes the disk.
it('does not destroy a computer on an old lease', async () => {
  const { driver, lease } = await machine();
  await driver.write(lease, 'notes.txt', bytes('the only copy'));
  const old = await driver.destroy({ ...lease, epoch: 0 });
  expect(old).toMatchObject({ ok: false, error: { code: 'STALE_LEASE' } });
  expect((await driver.read(lease, 'notes.txt')).ok).toBe(true);
});

it('does not take keys on an old lease', async () => {
  const { driver, lease } = await machine();
  const typed = await driver.input?.({ ...lease, epoch: 0 }, { kind: 'text', text: 'rm -rf .' });
  expect(typed).toMatchObject({ ok: false, error: { code: 'STALE_LEASE' } });
});

// SB-28: a call to a stopped machine gives an error, and doesn't start it.
it('runs and writes nothing on a stopped computer', async () => {
  const { driver, lease } = await machine();
  await driver.stop(lease);
  expect((await driver.exec(lease, 'echo hi', LIMITS)).ok).toBe(false);
  expect((await driver.write(lease, 'notes.txt', bytes('hi'))).ok).toBe(false);
});

// SB-31, and `fromSnapshot` of provision() and of Hands.take(). The new machine is empty.
it('starts a computer from a copy with the files of the copy', async () => {
  const { driver, lease } = await machine();
  await driver.write(lease, 'notes.txt', bytes('kept'));
  const copy = await driver.snapshot(lease);
  if (!copy.ok) throw new Error('The copy must be made');
  const handId = 'hand-2' as typeof HAND;
  const made = await driver.provision({ ...spec, handId, fromSnapshot: copy.value.snapshotId });
  if (!made.ok) throw new Error('The second machine must start');
  const second = { handId, epoch: 1, externalId: made.value.externalId };
  await driver.start(second);
  expect((await driver.read(second, 'notes.txt')).ok).toBe(true);
});

// SB-22.
it.each(['../secret', 'work/../../secret', '/etc/passwd'])('refuses to write to %s', async (path) => {
  const { driver, lease } = await machine();
  expect((await driver.write(lease, path, bytes('x'))).ok).toBe(false);
});

// SB-23, and the path that list() asks for.
it('lists only the folder that was asked for', async () => {
  const { driver, lease } = await machine();
  await driver.write(lease, 'src/a.ts', bytes('a'));
  await driver.write(lease, 'docs/b.md', bytes('b'));
  const rows = await driver.list(lease, 'src');
  if (!rows.ok) throw new Error('The folder must be listed');
  expect(rows.value.filter((row) => row.path.includes('b.md'))).toEqual([]);
  expect(rows.value.some((row) => row.path.includes('a.ts'))).toBe(true);
});

// SB-11, ENG-5 and ExecResult.stoppedBy: a signal that was given before the command even starts is not looked at.
it('does not finish a command whose stop signal was given', async () => {
  const { driver, lease } = await machine();
  const ran = await driver.exec(lease, 'echo hi', { ...LIMITS, signal: AbortSignal.abort() });
  expect(ran.ok ? ran.value.stoppedBy : 'signal').toBe('signal');
});

// SB-13 and SBX-3: the last part comes back, and the whole is in a file.
it('puts output over the limit into a file', async () => {
  const { driver, lease } = await machine();
  const ran = await driver.exec(lease, `echo ${'a'.repeat(50)}the end`, { ...LIMITS, maxBytes: 20 });
  if (!ran.ok) throw new Error('The command must run');
  expect(ran.value.stdout.length).toBeLessThanOrEqual(20);
  expect(ran.value.stdout).toContain('the end');
  expect(ran.value.spilledTo).toEqual(expect.any(String));
});

// SB-34: a file shows on the disk.
it('counts its files in the load of the disk', async () => {
  const { driver, lease } = await machine();
  await driver.write(lease, 'film.mp4', new Uint8Array(1_000_000));
  const load = await driver.load(lease);
  expect(load.ok && load.value.diskBytes).toBeGreaterThanOrEqual(1_000_000);
});

const page = { handId: HAND, epoch: 2, externalId: 'browser-1' };

// BR-28: "A lease with an old number is refused on every call". The fake looks at no number.
it('refuses a browser call on an old lease', async () => {
  const driver = fake<BrowserDriver>('BrowserDriver');
  await driver.open(page, 'https://example.invalid/');
  const old = await driver.click({ ...page, epoch: 1 }, { selector: 'button' });
  expect(old).toMatchObject({ ok: false, error: { code: 'STALE_LEASE' } });
});

// BR-04.
it('does not open an address inside our own network', async () => {
  const opened = await fake<BrowserDriver>('BrowserDriver').open(page, 'http://169.254.169.254/latest/meta-data/');
  expect(opened).toMatchObject({ ok: false, error: { code: 'SSRF_BLOCKED' } });
});

// BR-20.
it('goes back to the page before', async () => {
  const driver = fake<BrowserDriver>('BrowserDriver');
  await driver.open(page, 'https://example.invalid/first');
  await driver.open(page, 'https://example.invalid/second');
  await driver.back(page);
  const text = await driver.text(page);
  expect(text.ok && text.value.text).toContain('/first');
});

// BR-27, and liveView() in compute.ts: "Works once, for a minute".
it('gives a new live address each time', async () => {
  const driver = fake<BrowserDriver>('BrowserDriver');
  const [one, two] = [await driver.liveView?.(page), await driver.liveView?.(page)];
  if (!one?.ok || !two?.ok) throw new Error('The fake has a live view');
  expect(two.value.url).not.toBe(one.value.url);
});

const inControl = async (): Promise<{ control: Control; id: Parameters<Control['handBack']>[0] }> => {
  const control = fake<Control>('Control');
  await control.ask(HAND, 'login');
  const held = await control.take(HAND, MEERA);
  if (!held.ok) throw new Error('Meera must get control');
  return { control, id: held.value.id };
};

// Section 8.1: "One person has control at a time, and the others read who has it". The second one gets it, and sees what the first is typing into.
it('does not give control to a second person', async () => {
  const { control, id } = await inControl();
  expect((await control.take(HAND, LINA)).ok).toBe(false);
  expect((await control.input(id, MEERA, [{ kind: 'text', text: 'hi' }])).ok).toBe(true);
});

// BRW-3: control stays theirs. Someone else ends it, and the helper sees the screen while the first one types.
it('does not let someone else hand control back', async () => {
  const { control, id } = await inControl();
  expect((await control.handBack(id, LINA)).ok).toBe(false);
  expect(await control.helperMayLook(HAND)).toBe(false);
});

// HandFrame in computer.ts: covered is for everyone except the one in control, and only while someone has control.
it('shows a picture when nobody has control', async () => {
  const looking = fake<Pictures>('Pictures').watch(HAND, MEERA, 640, new AbortController().signal);
  const { value } = await looking[Symbol.asyncIterator]().next();
  expect(value).toMatchObject({ kind: 'picture' });
});
