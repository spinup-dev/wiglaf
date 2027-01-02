import { jsonSchema } from './src/index.ts';
import { rustTypes } from './src/rust-gen.ts';

export const make = () => ({
  'crates/core/src/generated.rs': rustTypes(jsonSchema()),
});
