/** What may wait for one device before it gets no more pieces: about 15 seconds of a model that writes fast. So a short stumble of a phone
 *  costs nothing, and a thousand devices that stopped reading hold 64 MB, not more with every word. */
export const MOST_WAITING = 64 * 1024;
/** A device that fell behind has read enough when this little is left. Then it gets what it missed in one go. */
export const ALMOST_READ = 8 * 1024;
/** Answers can't be left out, so they may wait longer. A device that goes on asking and doesn't read loses its line here. */
export const MOST_UNREAD = 1024 * 1024;
/** How often a device that fell behind is looked at. A socket doesn't say when it was read. */
export const LOOK_AGAIN_MS = 250;
/** Further behind than this, the screen is read again. */
export const MOST_MISSED = 500;
/** What a device may say before its line is open. */
export const MOST_HELD = 100;
