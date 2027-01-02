import type { Clock } from '@app/protocol';
import type { AnswerInvitation } from '../application/invitation.ts';
import { json, refusal } from './answers.ts';
import type { Asked } from './asking.ts';
import { invitationBody, readBody } from './body.ts';

type Needs = {
  readonly invitation: AnswerInvitation;
  readonly clock: Clock;
  readonly hashOfInvitation: (token: string) => string;
};

const tokenIn = ({ request }: Asked): string => new URL(request.url).pathname.split('/').at(-1) ?? '';

/** GET /api/v1/invitations/:token */
export const answerLookAtInvitation =
  ({ invitation, clock, hashOfInvitation }: Needs) =>
  async (asked: Asked): Promise<Response> => {
    const look = await invitation.look(hashOfInvitation(tokenIn(asked)));
    return look.ok ? json(look.value) : refusal(look.error, clock.now());
  };

/** POST /api/v1/invitations/:token */
export const answerInvitation =
  ({ invitation, clock, hashOfInvitation }: Needs) =>
  async (asked: Asked): Promise<Response> => {
    const key = asked.request.headers.get('idempotency-key');
    if (!key) return refusal({ code: 'BAD_INPUT' }, clock.now());
    const body = await readBody(asked.request, invitationBody);
    if (!body.ok) return refusal(body.error, clock.now());
    const press = { key, hash: hashOfInvitation(tokenIn(asked)), answer: body.value.answer };
    const answered = await invitation.run(asked.headers, press);
    return answered.ok ? json({}) : refusal(answered.error, clock.now());
  };
