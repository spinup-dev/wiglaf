// The shape of the folder-built registries. Every list is written by gen.ts, so the front door only re-exports them.

/** One thing the registry found in a folder. `id` is its folder or product file name; `path` is its marker file, repo-relative with forward slashes. */
export interface RegistryEntry {
  readonly id: string;
  readonly path: string;
}

/** The four kinds that are found by folder, in the order gen.ts writes them. */
export interface RegistryGroups {
  readonly blocks: readonly RegistryEntry[];
  readonly actors: readonly RegistryEntry[];
  readonly routes: readonly RegistryEntry[];
  readonly products: readonly RegistryEntry[];
}
