import { customType, numeric, timestamp } from 'drizzle-orm/pg-core';

export const bytea = customType<{ data: Buffer }>({ dataType: () => 'bytea' });
export const tsvector = customType<{ data: string }>({ dataType: () => 'tsvector' });

/** A moment, as Postgres writes it. Read as a Date it would lose its microseconds. */
export const instant = (name: string) => timestamp(name, { withTimezone: true, mode: 'string' });

/** US dollars with 6 decimals. A string, so that reading money never rounds it. */
export const usd = (name: string) => numeric(name, { precision: 12, scale: 6 });
