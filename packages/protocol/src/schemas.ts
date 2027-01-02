import type { ZodType } from 'zod';
import type { CommandId } from './commands.ts';
import type { CompanionMessage, FromExtension, GatewayMessage, ToExtension } from './companion.ts';
import { type CommandIo, commandSchemas } from './schemas-commands.ts';
import { companionMessage, fromExtension, gatewayMessage, toExtension } from './schemas-companion.ts';
import { screenPart } from './schemas-core.ts';
import type { Mode } from './schemas-kit.ts';
import { clientCommand, serverEvent } from './schemas-wire.ts';
import type { ScreenPart } from './screen.ts';
import type { ClientCommand, ServerEvent } from './wire.ts';

export type Side = 'server' | 'client';

export type SideSchemas = {
  ClientCommand: ZodType<ClientCommand>;
  ServerEvent: ZodType<ServerEvent>;
  ScreenPart: ZodType<ScreenPart>;
  GatewayMessage: ZodType<GatewayMessage>;
  CompanionMessage: ZodType<CompanionMessage>;
  ToExtension: ZodType<ToExtension>;
  FromExtension: ZodType<FromExtension>;
  commands: Record<CommandId, CommandIo>;
};

const typed = <T>(schema: ZodType): ZodType<T> => schema as unknown as ZodType<T>;

const side = (mode: Mode): SideSchemas => ({
  ClientCommand: typed<ClientCommand>(clientCommand(mode)),
  ServerEvent: typed<ServerEvent>(serverEvent(mode)),
  ScreenPart: typed<ScreenPart>(screenPart(mode)),
  GatewayMessage: typed<GatewayMessage>(gatewayMessage(mode)),
  CompanionMessage: typed<CompanionMessage>(companionMessage(mode)),
  ToExtension: typed<ToExtension>(toExtension(mode)),
  FromExtension: typed<FromExtension>(fromExtension(mode)),
  commands: commandSchemas(mode) as Record<CommandId, CommandIo>,
});

/** The same schemas twice: one refuses a field it doesn't know, one passes over it. */
export const schemas: Record<Side, SideSchemas> = { server: side('server'), client: side('client') };
