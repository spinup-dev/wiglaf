/** How a package shows what it draws to the picture check. Each folder that draws has one file drawn.tsx beside its door, such as
 *  packages/ui-web/controls/drawn.tsx, packages/blocks/tasks/web/drawn.tsx or packages/blocks/tasks/mobile/drawn.tsx, which exports `drawn: Drawn<ComponentType>`.
 *  It holds the real thing, with made-up data. Nothing in it may come from design/, and the checker looks. C is the component type of React or React Native. */
export interface Drawn<C> {
  /** By the names of design/parts.json and its drawings: { Button: { 'plain.rest': ..., 'plain.working': ... } }.
   *  Leave out a state that ends in hover, pressed or focus: the check really moves the pointer, presses and tabs there, from the first state of that kind. */
  parts?: Record<string, Record<string, C>>;
  /** By the ids of design/motion.json. */
  moves?: Record<string, DrawnMove<C>>;
  /** By the ids of design/screens.json: the block's own page with the fake client, at the person, time and state of that file. Without the left bar, which comes from the mockup. */
  screens?: Record<string, C>;
}
export interface DrawnMove<C> {
  /** As it is just before. It fills a frame as big as `scene` in motion.json says. Each part that moves carries data-move, or testID on the phone. */
  Scene: C;
  play: DrawnStep[];
}
/** What happens, and at which millisecond: 0 is the moment the press is let go, or the news comes. The names are those of data-move, data-part or testID.
 *  press: down for 60 ms, and let go at `at`. hover: the pointer comes. leave: it goes away. key: one key, such as Tab. write: into what has the focus. run: news from the server. */
export type DrawnStep = { at: number } & (
  | { press: string }
  | { hover: string }
  | { leave: string }
  | { key: string }
  | { write: string }
  | { run(): void }
);
