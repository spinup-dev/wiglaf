// The sales product: the customer list (records) as its home, with the same blocks the assistant runs on.
// SHP-4: its own address picks it, it opens on Customers, and it differs from assistant only in this file.
import type { ProductDefinition } from '../packages/protocol/src/index.ts';

export const sales: ProductDefinition = {
  id: 'sales',
  hosts: ['sales.wiglaf.example'],
  actorKind: 'agent',
  defaultSandboxTier: 0,
  defaultBrowserTier: 1,
  brief: false,
  // The records block ships the sales CRM template, whose first page is Customers.
  templates: ['records/sales'],
  home: 'block:records',
  layout: 'deck',
  blocks: [
    { id: 'records' },
    { id: 'tasks' },
    { id: 'chat' },
    { id: 'email' },
    { id: 'schedule' },
    { id: 'connections' },
    { id: 'approvals' },
    { id: 'search' },
    { id: 'library' },
    { id: 'settings' },
  ],
};
