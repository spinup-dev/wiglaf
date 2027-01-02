// The front door of the registry. The lists themselves are made by gen.ts from the folders
// (packages/blocks, services/actors/src, services/gateway/src/routes, products); this file only names them.
// Add a block, actor, route or product in its folder, then run `pnpm gen`.
export { actors, blocks, products, routes } from './generated.ts';
export type { RegistryEntry, RegistryGroups } from './types.ts';
