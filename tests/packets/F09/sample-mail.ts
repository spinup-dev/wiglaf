// The sample mail block: one consequential send with a full approval card effect.
import type { BlockCommand, BlockManifest, InputOf, OutputOf } from '../../../packages/protocol/src/index.ts';
import { io, type SampleProbes } from './sample-shared.ts';

export const makeMailBlock = (probes: SampleProbes): BlockManifest => {
  const send: BlockCommand<InputOf<'mail.send'>, OutputOf<'mail.send'>> = {
    id: 'mail.send',
    version: '1',
    title: (input) => `Send email to ${input.to.length} people?`,
    ...io('mail.send'),
    risk: 'consequential',
    usedBy: 'both',
    effect: async (_ctx, input) => ({
      yesLabel: `Send to ${input.to.length} person`,
      destination: input.to.join(', '),
      account: { connectionId: input.connectionId, label: 'meera@lantern.events' },
      recipients: input.to.map((address) => ({ address, as: 'to' as const })),
      files: [],
      subject: input.subject,
      body: input.body,
    }),
    run: async () => {
      probes.mailSent += 1;
      return { ok: true, value: { id: `mail-${probes.mailSent}` } };
    },
  };

  return {
    id: 'mail',
    version: '1.0.0',
    name: 'Mail',
    icon: 'mail',
    stores: 'nothing',
    pages: [{ path: '/mail', size: 'page' }],
    items: [],
    commands: [send],
    events: [],
  };
};
