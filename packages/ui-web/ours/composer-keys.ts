/** What a key press says of itself. */
type Pressed = { key: string; shiftKey: boolean; keyCode: number; nativeEvent: { isComposing: boolean } };

/** Somebody who writes Hindi with an input method presses Enter to take a word. Safari says so only with this old number. */
const TAKES_A_WORD = 229;

/** Enter sends. With Shift it begins a new line, and while a word is being put together it takes that word. */
export const isSend = ({ key, shiftKey, keyCode, nativeEvent }: Pressed): boolean =>
  key === 'Enter' && !shiftKey && !nativeEvent.isComposing && keyCode !== TAKES_A_WORD;
