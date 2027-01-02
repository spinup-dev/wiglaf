import type { Me, Role, UserId, WorkspaceId } from '../../../protocol/src/index.ts';
import type { LanternWorld } from '../../world/index.ts';

type Member = LanternWorld['people'][number];
const memberOf = ({ people, workspace: { as } }: LanternWorld): Member | undefined =>
  people.find(({ name }) => as !== null && (name === as || name.split(' ')[0] === as));

/** Someone the story doesn't know, such as "a new person", is a guest until `me` says more. */
export const roleIn = (world: LanternWorld): Role => memberOf(world)?.role ?? 'guest';

export const meOf = (worlds: readonly LanternWorld[], given: Partial<Me> = {}): Me => {
  const [first] = worlds;
  const member = first && memberOf(first);
  return {
    id: member?.id ?? ('user_new' as UserId),
    name: member?.name ?? first?.workspace.as ?? '',
    email: member?.email ?? 'new@example.invalid',
    language: 'en',
    workspaces: worlds.map((world) => ({
      id: world.workspace.id,
      name: world.workspace.name,
      type: 'team',
      role: roleIn(world),
    })),
    mustAgree: [],
    ...given,
  };
};

/** What useConnection says once nobody is signed in any more, as with the real client. */
export const NOBODY: Me = { ...meOf([]), id: '' as UserId, name: '', email: '' };
export const NOWHERE = '' as WorkspaceId;
