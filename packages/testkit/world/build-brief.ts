// The morning brief, from story.brief: five things, each with the source it was read from.
import type { Brief } from '../../../protocol/src/index.ts';
import { arr, obj, section, str } from './story.ts';
import { tueAt } from './time.ts';
import type { Registry } from './registry.ts';

export const buildBrief = (reg: Registry): Brief => {
  const brief = obj(section('brief'));
  const items = arr(brief.items).map((row, i) => {
    const [text = '', detail = '', source = ''] = row as string[];
    const from = reg.ref('brief', 'source', `brief_${i + 1}`, { source });
    return {
      id: `brief_item_${i + 1}`,
      text,
      ...(detail ? { detail } : {}),
      from,
      done: false,
    };
  });
  return {
    day: 'Tuesday, January 5',
    title: str(brief.title),
    line: str(brief.line),
    items,
    madeAt: tueAt(str(brief.at, '07:30')),
  };
};
