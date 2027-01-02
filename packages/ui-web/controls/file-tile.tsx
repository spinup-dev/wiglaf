import type { IconName } from '@app/tokens/web';
import { Icon } from './icon.tsx';

const LOOKS = {
  doc: { hue: 'pink', icon: 'file-text' },
  sheet: { hue: 'amber', icon: 'sheet' },
  slides: { hue: 'mint', icon: 'presentation' },
  app: { hue: 'violet', icon: 'layout-grid' },
  board: { hue: 'sky', icon: 'pen-tool' },
  film: { hue: 'coral', icon: 'film' },
} as const satisfies Record<string, { hue: string; icon: IconName }>;

export type FileKind = keyof typeof LOOKS;
export type FileTileProps = {
  kind: FileKind;
};

/** The sign of a file, in the color of its kind. */
export const FileTile = ({ kind }: FileTileProps) => {
  const { hue, icon } = LOOKS[kind];
  return (
    <span
      className="relative flex size-36 shrink-0 items-center justify-center rounded-button text-on-hue"
      style={{ backgroundImage: `linear-gradient(160deg, var(--${hue}-light), var(--${hue}) 70%)` }}
    >
      <Icon name={icon} size={20} />
    </span>
  );
};
