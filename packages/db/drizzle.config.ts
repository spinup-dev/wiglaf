import { defineConfig } from 'drizzle-kit';

// Only for reading a database back and comparing it (DAT-4). The SQL in contracts/postgres makes the tables, never drizzle-kit.
export default defineConfig({ dialect: 'postgresql', schema: './src/schema/index.ts', out: './drizzle' });
