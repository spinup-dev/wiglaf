import { createContext, Fragment, type ReactNode, useContext, useSyncExternalStore } from 'react';
import type { OpenClient } from '../application/types.ts';

const Context = createContext<OpenClient | null>(null);
export const useClient = (): OpenClient => {
  const client = useContext(Context);
  if (!client) throw new Error('The four hooks of packages/client need a <ClientProvider> around them');
  return client;
};

/** Everything inside belongs to one person in one workspace. After a switch it starts anew, and after signing out it's gone,
 *  so nothing that a part remembered by itself stays behind. */
export const ClientProvider = ({
  client,
  signedOut = null,
  children,
}: {
  client: OpenClient;
  /** Shown once nobody is signed in, also when the session was ended from another device. */
  signedOut?: ReactNode;
  children?: ReactNode;
}): ReactNode => {
  const { ground } = client;
  const { workspaceId } = useSyncExternalStore(ground.onHere, ground.here, ground.here);
  if (!ground.isOpen()) return signedOut;
  return (
    <Context value={client}>
      <Fragment key={workspaceId}>{children}</Fragment>
    </Context>
  );
};
