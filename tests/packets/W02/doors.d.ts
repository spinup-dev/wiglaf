// The two doors of packages/client, as the page of harness.tsx imports them. page.ts puts the real ones in their place.
declare module 'virtual:client' {
  import type { ReactNode } from 'react';
  import type { Hooks } from '../../../packages/protocol/src/index.ts';
  import type { Door, OpenClient } from './built.ts';

  export const createClient: Door['createClient'];
  export const ClientProvider: (props: { client: OpenClient; children?: ReactNode }) => ReactNode;
  export const useRead: Hooks['useRead'];
  export const useCommand: Hooks['useCommand'];
  export const useWire: Hooks['useWire'];
  export const useConnection: Hooks['useConnection'];
}
declare module 'virtual:client/web' {
  import type { WebDoor } from './built.ts';

  export const browserNeeds: WebDoor['browserNeeds'];
}
