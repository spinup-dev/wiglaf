import type { ZodType } from 'zod';
import { z } from 'zod';
import { type Side, schemas } from './schemas.ts';
import { recordSchemaOf } from './schemas-kit.ts';

const MESSAGES = [
  'ClientCommand',
  'ServerEvent',
  'ScreenPart',
  'GatewayMessage',
  'CompanionMessage',
  'ToExtension',
  'FromExtension',
] as const;

type MessageName = (typeof MESSAGES)[number];

const plain = (schema: ZodType): unknown =>
  z.toJSONSchema(schema, {
    io: 'input',
    unrepresentable: 'any',
    override: ({ zodSchema, jsonSchema }) => {
      const record = recordSchemaOf(zodSchema);
      if (record !== undefined) Object.assign(jsonSchema, record);
    },
  });

const oneSide = (side: Side): Record<string, unknown> =>
  Object.fromEntries(MESSAGES.map((name: MessageName) => [name, plain(schemas[side][name])]));

/** The shapes of today, as plain JSON Schema data. */
export const jsonSchema = (): unknown => ({ server: oneSide('server'), client: oneSide('client') });
