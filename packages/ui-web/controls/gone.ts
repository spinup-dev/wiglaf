import { useState } from 'react';

/** A picture from elsewhere may be gone one day. Then it's as if there never was one, until another address comes. */
export const useUnlessGone = (picture: string | undefined) => {
  const [gone, setGone] = useState<string>();
  return { picture: picture === gone ? undefined : picture, onError: () => setGone(picture) };
};
