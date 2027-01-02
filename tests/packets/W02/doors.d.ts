// The two doors of packages/client, as the page of harness.tsx imports them. page.ts puts the real ones in their place.
declare module 'virtual:client' {
  type Door = import('./built.ts').Door;
  type Node = import('react').ReactNode;
  type Client = import('./built.ts').OpenClient;

  export const createClient: Door['createClient'];
  export const ClientProvider: (props: { client: Client; children?: Node }) => Node;
  export const useRead: Door['useRead'];
  export const useCommand: Door['useCommand'];
  export const useWire: Door['useWire'];
  export const useConnection: Door['useConnection'];
}
declare module 'virtual:client/web' {
  export const browserNeeds: import('./built.ts').WebDoor['browserNeeds'];
}
