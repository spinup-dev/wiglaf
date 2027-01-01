// Faults: two ways to bring the whole bot to a halt. Nobody's work gets on main until a person steps in.
//   tools/ci/group.ts:36   titleOf asks findJob, which throws when a plan in the same group has taken the packet away. The run breaks off,
//                          and so does each one after it, since both branches are still there
//   tools/ci/group.ts:118  only the first 8 names are tried. While main is red nobody goes back, so these 8 stay the first ones, and the
//                          one that mends main is never looked at. `any` is false, so merge.yml doesn't start another run either
import { describe, expect, it } from 'vitest';
import { planted, quickRepo, together } from '../bot.ts';
import { json } from '../help.ts';

type Plan = { packets: { id: string }[] };
const EIGHT = ['A05', 'E04', 'E07', 'K10', 'K12', 'K28', 'K30', 'X03'].map((id) => `${id}-tests`);

describe('the bot goes on', () => {
  it.concurrent('when a plan takes away the packet of a job that was handed in', async () => {
    const repo = quickRepo();
    const plan = JSON.parse(repo.read('build/packets.json')) as Plan;
    const without = { ...plan, packets: plan.packets.filter((packet) => packet.id !== 'E04') };
    repo.branch('plan/without-e04', { 'build/packets.json': json(without) });
    repo.branch('ready/E04-tests', planted('E04-tests'));
    repo.branch('ready/K12-tests', planted('K12-tests'));
    const { group } = await together(repo);
    expect(group.good.map((one) => one.name)).toContain('ready/K12-tests');
  });
  it.concurrent('when main is red and the ninth branch mends it', async () => {
    const repo = quickRepo(planted('main', 'main'));
    for (const job of EIGHT) repo.branch(`ready/${job}`, planted(job));
    repo.branch('ready/X09-build', planted('main'));
    const { group, output } = await together(repo);
    // If it isn't this run's turn, there has to be another run: `land` starts it, and that only runs when any=true.
    expect(group.good.map((one) => one.name).join() + output).toMatch(/ready\/X09-build|any=true/);
  });
});
