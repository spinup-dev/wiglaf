import { sizes, themes } from './generated.ts';

const { light } = themes;
/** Mail programs know no variables and often no dark theme. So an email has plain values, from the light one. */
export const email = {
  background: light.background,
  panel: light.panel,
  ink: light.ink,
  inkQuiet: light['ink-quiet'],
  line: light.line,
  yes: light.coral,
  onYes: light['on-coral'],
  radius: sizes.radius,
  type: sizes.type,
} as const;
