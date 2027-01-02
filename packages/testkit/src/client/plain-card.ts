import {
  type Approval,
  type ApprovalId,
  argsHash,
  type CommandId,
  type Millis,
  type Recipient,
  type UserId,
} from '../../../protocol/src/index.ts';

const WEEK = 7 * 86_400_000;
const AS = ['to', 'cc', 'bcc'] as const;

const recipientsOf = (input: object): Recipient[] =>
  AS.flatMap((as) => {
    const addresses: unknown = Reflect.get(input, as);
    return Array.isArray(addresses) ? addresses.map((address) => ({ address: String(address), as })) : [];
  });
const textOf = (input: object, field: 'subject' | 'body'): Record<string, string> => {
  const text: unknown = Reflect.get(input, field);
  return typeof text === 'string' ? { [field]: text } : {};
};

/** The card that waits when an act needs a yes. The real one comes from the block's effect(), so here it holds only what the input says. */
export const plainCard = (p: { n: number; command: CommandId; input: object; by: UserId; at: Millis }): Approval => {
  const recipients = recipientsOf(p.input);
  return {
    id: `approval_fake_${p.n}` as ApprovalId,
    askedBy: { kind: 'person', id: p.by },
    title: `${p.command}?`,
    tool: p.command,
    toolVersion: '1',
    args: p.input,
    argsHash: argsHash(p.command, '1', p.input),
    standingAllowed: false,
    status: 'pending',
    expiresAt: p.at + WEEK,
    yesLabel: p.command,
    destination: recipients.map(({ address }) => address).join(', '),
    recipients,
    files: [],
    ...textOf(p.input, 'subject'),
    ...textOf(p.input, 'body'),
  };
};
