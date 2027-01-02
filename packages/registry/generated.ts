// Made by packages/registry/gen.ts from the folders. Do not edit: run `pnpm gen`.
import { assistant } from "../../products/assistant.ts";
import { sales } from "../../products/sales.ts";
import type { ProductEntry, RegistryEntry } from './types.ts';

export const blocks: readonly RegistryEntry[] = [
];

export const actors: readonly RegistryEntry[] = [
  { id: "quota", path: "services/actors/src/quota/index.ts" },
];

export const routes: readonly RegistryEntry[] = [
];

export const channels: readonly RegistryEntry[] = [
  { id: "discord", path: "services/gateway/src/channels/discord/index.ts" },
  { id: "email", path: "services/gateway/src/channels/email/index.ts" },
  { id: "imessage", path: "services/gateway/src/channels/imessage/index.ts" },
  { id: "slack", path: "services/gateway/src/channels/slack/index.ts" },
  { id: "telegram", path: "services/gateway/src/channels/telegram/index.ts" },
  { id: "whatsapp", path: "services/gateway/src/channels/whatsapp/index.ts" },
];

export const products: readonly ProductEntry[] = [
  { id: "assistant", path: "products/assistant.ts", definition: assistant },
  { id: "sales", path: "products/sales.ts", definition: sales },
];
