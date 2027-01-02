// The lists are made from the folders by gen.ts. Add a folder and run `pnpm gen`: nobody edits them.
export { type Address, pickProduct } from './domain/pick-product.ts';
export { actors, blocks, channels, products, routes } from './generated.ts';
export type { ProductEntry, RegistryEntry } from './types.ts';
