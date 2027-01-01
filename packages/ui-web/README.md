# ui-web

The parts of the web app, as drawn in `design/parts/web/`.

```tsx
import { Button, Icon } from '@app/ui-web';

<Button label="Send to 3 people" kind="yes" size="main" state={state} onPress={send} />
<Icon name="share" size={18} />
```

- `Button` shows its ring by itself while `state` is `working`, and a check while it's `done`. Its width stays.
- `controls/` has what you press and fill in. So far `Button` and `Icon`: F22 makes the rest, F23 makes `surfaces/`.
- `drawn.tsx` shows each part, state and movement to the picture check.
