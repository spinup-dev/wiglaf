// The assistant product: the all-day helper the product starts as. One file per product in products/,
// found by packages/registry by file name; its web addresses pick it. A product is a list of block ids.
import type { ProductDefinition } from '../packages/protocol/src/index.ts';

export const assistant: ProductDefinition = {
  id: 'assistant',
  hosts: ['wiglaf.example', 'www.wiglaf.example'],
  actorKind: 'agent',
  // The cheapest tiers by default; a task that needs more asks for it when the sandbox or browser starts.
  defaultSandboxTier: 0,
  defaultBrowserTier: 1,
  brief: true,
  home: 'today',
  layout: 'deck',
  blocks: [
    { id: 'today' },
    { id: 'chat' },
    { id: 'approvals' },
    { id: 'tasks' },
    { id: 'helpers' },
    { id: 'schedule' },
    { id: 'brief' },
    { id: 'live-screens' },
    { id: 'connections' },
    { id: 'search' },
    { id: 'library' },
    { id: 'rooms' },
    { id: 'memory' },
    { id: 'settings' },
  ],
};
