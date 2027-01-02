import type { Ref } from '../../protocol/src/index.ts';
import type { ClientNeeds, Line, LineListener } from '../domain/ports.ts';
import { browserStore } from './device-store.ts';
import { askOver } from './requests.ts';

const connectTo =
  (address: string) =>
  (path: string, protocols: readonly string[], listener: LineListener): Line => {
    // https becomes wss, and http becomes ws.
    const url = new URL(path, address);
    url.protocol = url.protocol.replace('http', 'ws');
    const socket = new WebSocket(url, [...protocols]);
    socket.onopen = () => listener.opened();
    socket.onmessage = ({ data }) => {
      if (typeof data === 'string') listener.heard(data);
    };
    socket.onclose = ({ code }) => listener.closed(code);
    return {
      send: (text) => {
        if (socket.readyState === WebSocket.OPEN) socket.send(text);
      },
      close: () => socket.close(),
    };
  };

const network: ClientNeeds['network'] = {
  isOnline: () => navigator.onLine,
  listen: (changed) => {
    const up = (): void => changed(true);
    const down = (): void => changed(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  },
};
const clock: ClientNeeds['clock'] = {
  now: () => Date.now(),
  after: (ms, run) => {
    const timer = setTimeout(run, ms);
    return () => clearTimeout(timer);
  },
};
/** crypto.randomUUID() is missing on an address without https, such as a server at home. */
const newKey = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');

/** Everything createClient() needs, from a real browser. `address` is where the gateway answers, such as location.origin. */
export const browserNeeds = ({ address, open }: { address: string; open(ref: Ref): void }): ClientNeeds => ({
  ask: askOver(address),
  connect: connectTo(address),
  store: browserStore(),
  clock,
  network,
  newKey,
  open,
});
