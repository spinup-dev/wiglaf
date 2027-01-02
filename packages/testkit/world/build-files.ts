// The Library files in story.files, as protocol Artifacts with deterministic hashes and versions.
import type { Artifact, ArtifactKind } from '../../../protocol/src/index.ts';
import { obj, section, str } from './story.ts';
import { tueAt } from './time.ts';
import { sha256 } from './hash.ts';
import type { Registry } from './registry.ts';

const KIND: Record<string, ArtifactKind> = {
  doc: 'doc',
  sheet: 'sheet',
  site: 'site',
  slide: 'slide',
  dashboard: 'dashboard',
  whiteboard: 'whiteboard',
  design: 'design',
  film: 'motion',
  pictures: 'file',
};

export const buildFiles = (reg: Registry): Artifact[] => {
  const files = obj(section('files'));
  return Object.entries(files).map(([key, raw], i) => {
    const f = obj(raw);
    const kind = KIND[str(f.kind)] ?? 'file';
    const artifact: Artifact = {
      id: `art_${key.replace(/-/g, '_')}` as Artifact['id'],
      kind,
      title: str(f.title, key),
      hash: sha256(`file:${key}`),
      version: 1 + (i % 4),
      privacy: 'private_no_train',
      madeBy: str(f.by, 'Quill'),
      pinned: i < 3,
      updatedAt: tueAt(`0${8 + (i % 2)}:${String(10 + i * 4).slice(-2)}`),
    };
    reg.ref('files', 'artifact', key, artifact);
    return artifact;
  });
};

/** The Ref of a story file key, e.g. venue-comparison. */
export const fileRef = (key: string): string => `item://files/artifact/${key}`;
