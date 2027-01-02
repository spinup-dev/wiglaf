export default {
  dialect: 'postgresql',
  schema: [
    './src/schema/tables-1.ts',
    './src/schema/tables-2.ts',
    './src/schema/tables-3.ts',
    './src/schema/tables-4.ts',
    './src/schema/tables-5.ts',
    './src/schema/tables-6.ts',
    './src/schema/tables-7.ts',
  ],
  out: './drizzle',
};
