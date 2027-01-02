// A page of the sample in each of its seven states, drawn by the kit, for BLK-7.spec.ts. The stage of the picture check finds this
// file by itself. Until F09 is built there's no kit to draw with, and then it holds nothing out.
import type { ComponentType, FunctionComponent } from 'react';
import type { Drawn } from '../../../../contracts/protocol/drawn.ts';
import type { PageStateProps, WebDoor } from '../built.ts';
import { PAGE, STATES, type StateName } from './states.ts';

const doors = import.meta.glob<Partial<WebDoor>>('../../../../packages/block-kit/web/index.tsx');
const PageState = (await Object.values(doors)[0]?.())?.PageState;
const reader = { language: 'en', timeZone: 'Asia/Kolkata' };

/** The box has the size of a panel on `States`. The kit fills it. */
const inBox = (Kit: FunctionComponent<PageStateProps & { reader: typeof reader }>, props: PageStateProps) => () => (
  <div style={{ display: 'flex', width: 328, height: 163 }}>
    <Kit {...props} reader={reader} />
  </div>
);
const parts: Record<string, ComponentType> = PageState
  ? Object.fromEntries((Object.keys(STATES) as StateName[]).map((name) => [name, inBox(PageState, STATES[name].props)]))
  : {};
export const drawn: Drawn<ComponentType> = PageState ? { parts: { [PAGE]: parts } } : {};
