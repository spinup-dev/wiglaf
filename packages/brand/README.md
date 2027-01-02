# brand

The name, the mark and the characters, each written once. Everything that says "Wiglaf" or draws one asks here.

```ts
import { brand, figure, mark } from '@app/brand';

brand.name;                                        // for a title, an email, a notice
mark({ ink, ground });                             // the helmet with the round shield
figure({ trade: 'web', size: 40, theme: 'light', look: [0, -3] }); // Scout, looking up at you
```

- Both drawings are lists of shapes, not markup: `{ tag, at }`. The web draws them with React, the phone with react-native-svg, an email as text with `svgText()`.
- A figure's shapes have a `layer`: body, open, eyes, shut, mouth, shield. Faces move by moving only `eyes` and squeezing `open`, with the numbers of `movements.faces`.
- `look` is where the eyes go, in the figure's own units: `[0, -3]` is up. Shut eyes mean it can't see, and nothing else.
- Under 34 px, or in a tile, leave the shield out.

The domains are settings (`APP_DOMAIN`, `SITES_DOMAIN`), since a test server has others. `brand.site` is only for what's printed.
The drawings come from `design/brand/`, and `mark.test.ts` and `figure.test.ts` compare them.
