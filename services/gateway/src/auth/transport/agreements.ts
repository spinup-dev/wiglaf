import type { Clock, ErrorCode } from '@app/protocol';
import type { Agree } from '../application/agree.ts';
import { json, refusal } from './answers.ts';
import type { Asked } from './asking.ts';
import { agreementsBody, readBody } from './body.ts';

type Needs = { readonly agree: Agree; readonly clock: Clock };
const BAD_INPUT: ErrorCode = 'BAD_INPUT';

/**
 * POST /api/v1/me/agreements. PROVISIONAL, as application/agree.ts says. The same yes twice is one yes, whatever its key,
 * so the key is asked for and not kept.
 */
export const answerAgreements =
  ({ agree, clock }: Needs) =>
  async ({ request, headers }: Asked): Promise<Response> => {
    if (!request.headers.get('idempotency-key')) return refusal({ code: BAD_INPUT }, clock.now());
    const agreed = await agree.run(headers, async () => {
      const body = await readBody(request, agreementsBody);
      return body.ok ? { ok: true, value: body.value.agreed } : body;
    });
    return agreed.ok ? json({ ok: true }) : refusal(agreed.error, clock.now());
  };
