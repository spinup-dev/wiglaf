import { RIGHTS, type Right, type Role } from '../../protocol/src/index.ts';

/** The table of policy.ts. What it answers with a condition is a yes here, and who asks looks at the condition. */
export const mayDo = (role: Role, right: Right, membersMayAddTools = false): boolean => {
  const answer = RIGHTS[right]?.[role] ?? 'no';
  return answer === 'if_allowed' ? membersMayAddTools : answer !== 'no';
};
