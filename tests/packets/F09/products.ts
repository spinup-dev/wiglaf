// The two products block-kit must serve with no change to its code: assistant and sales.
// They are ProductDefinitions from the frozen contract; the real products/ files come later.
import type { ProductDefinition } from '../../../packages/protocol/src/index.ts';

export const ASSISTANT_PRODUCT: ProductDefinition = {
  id: 'assistant',
  hosts: ['app.wiglaf.local'],
  actorKind: 'agent',
  defaultSandboxTier: 1,
  defaultBrowserTier: 1,
  brief: true,
  blocks: [{ id: 'tasks', pinned: true }, { id: 'docs', pinned: true }, { id: 'records' }, { id: 'mail' }],
  home: 'today',
  layout: 'deck',
};

export const SALES_PRODUCT: ProductDefinition = {
  id: 'sales',
  hosts: ['sales.wiglaf.local'],
  actorKind: 'agent',
  defaultSandboxTier: 1,
  defaultBrowserTier: 1,
  brief: true,
  blocks: [{ id: 'records', pinned: true }, { id: 'tasks' }, { id: 'mail' }],
  home: 'block:records',
  templates: ['records/sales'],
  layout: 'board',
};
