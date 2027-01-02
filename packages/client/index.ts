export { createClient } from './application/create-client.ts';
export type { Waiting } from './application/outbox.ts';
export type { OpenClient } from './application/types.ts';
export type { Answered, Asked, ClientNeeds, DeviceStore, Line, LineListener } from './domain/ports.ts';
export { useCommand, useConnection, useRead, useWaiting, useWire } from './react/hooks.ts';
export { ClientProvider } from './react/provider.tsx';
