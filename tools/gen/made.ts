/** Path of a file, and what it should hold. */
export type Made = Record<string, string>;
/** What a package's gen.ts exports as "make". */
export type Maker = () => Made | Promise<Made>;
