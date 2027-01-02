// The workspace's address book: every Ref a recorded screen can point at exists here, and call refs
// carry the number the phone dialler uses. Refs are item://<block>/<type>/<id>, exactly three segments.
import type { Ref } from '../../../protocol/src/index.ts';

const safeId = (id: string): string =>
  id
    .normalize('NFKD')
    .replace(/[’']/g, '')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();

export class Registry {
  readonly items: Record<string, unknown> = {};
  readonly phones: Record<string, string> = {};

  /** Adds (or replaces) one item and returns its deterministic Ref. */
  ref(block: string, type: string, id: string, value?: unknown): Ref {
    const ref = `item://${block}/${type}/${safeId(id) || 'item'}` as Ref;
    if (value !== undefined || !(ref in this.items)) this.items[ref] = value ?? true;
    return ref;
  }

  /** The number behind a call action. The same Ref is also an item. */
  phone(ref: Ref, number: string): void {
    this.phones[ref] = number;
  }

  asItems(): Record<Ref, unknown> {
    return this.items as Record<Ref, unknown>;
  }

  asPhones(): Record<Ref, string> {
    return this.phones as Record<Ref, string>;
  }
}
