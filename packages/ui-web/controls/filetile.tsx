import type { IconName } from '@app/tokens/web';
import { Icon } from './icon.tsx';

export type FileTileKind =
  | 'doc'
  | 'sheet'
  | 'slide'
  | 'slides'
  | 'site'
  | 'whiteboard'
  | 'board'
  | 'design'
  | 'design_system'
  | 'dashboard'
  | 'motion'
  | 'film'
  | 'code'
  | 'file'
  | 'app'
  | 'page'
  | 'record';

export type FileTileProps = {
  kind: FileTileKind;
};

type TileLook = { hue: string; icon: IconName };

const LOOKS: Record<FileTileKind, TileLook> = {
  doc: { hue: 'pink', icon: 'file-text' },
  sheet: { hue: 'amber', icon: 'sheet' },
  slide: { hue: 'mint', icon: 'presentation' },
  slides: { hue: 'mint', icon: 'presentation' },
  site: { hue: 'sky', icon: 'pen-tool' },
  whiteboard: { hue: 'sky', icon: 'pen-tool' },
  board: { hue: 'sky', icon: 'pen-tool' },
  design: { hue: 'sky', icon: 'pen-tool' },
  design_system: { hue: 'sky', icon: 'pen-tool' },
  dashboard: { hue: 'amber', icon: 'chart' },
  motion: { hue: 'coral', icon: 'film' },
  film: { hue: 'coral', icon: 'film' },
  code: { hue: 'mint', icon: 'file-code' },
  file: { hue: 'pink', icon: 'file-text' },
  app: { hue: 'violet', icon: 'layout-grid' },
  page: { hue: 'sky', icon: 'pen-tool' },
  record: { hue: 'amber', icon: 'sheet' },
};

/** The sign of a file, in the color of its kind. */
export const FileTile = ({ kind }: FileTileProps) => {
  const look = LOOKS[kind] ?? LOOKS.file;
  return (
    <span
      className="relative flex shrink-0 size-36 items-center justify-center rounded-button text-on-hue"
      style={{
        backgroundImage: `linear-gradient(160deg, var(--${look.hue}-light), var(--${look.hue}) 70%)`,
      }}
    >
      <Icon name={look.icon} size={20} />
    </span>
  );
};
