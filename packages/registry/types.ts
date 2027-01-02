import type { ProductDefinition } from '../protocol/src/index.ts';

/** One thing that gen.ts found. `id` is its folder or file name. `path` is the file that marks it, from the top of the repo. */
export interface RegistryEntry {
  readonly id: string;
  readonly path: string;
}

/** A product is plain data, so its list comes with it. */
export interface ProductEntry extends RegistryEntry {
  readonly definition: ProductDefinition;
}

/** Everything that is found by folder, in the order gen.ts writes it. */
export interface RegistryGroups {
  readonly blocks: readonly RegistryEntry[];
  readonly actors: readonly RegistryEntry[];
  readonly routes: readonly RegistryEntry[];
  readonly channels: readonly RegistryEntry[];
  readonly products: readonly RegistryEntry[];
}
