import type { ComponentType } from 'react';
import { Button, Icon } from '../controls/index.ts';
import { HelperTile } from './brand-svg.tsx';
import { ACCOUNT, CHANNELS, COPY, HELPERS, NAV_ITEMS, noop, TABLE_COLUMNS, TABLE_ROWS } from './drawn-data.ts';
import { Header } from './header.tsx';
import { Pane } from './pane.tsx';
import { Panel } from './panel.tsx';
import { Rail, RailRow } from './rail.tsx';
import { Row } from './row.tsx';
import { SettingsListItem } from './settings-list.tsx';
import { Sidebar, SidebarRow } from './sidebar.tsx';
import { StepBar } from './step-bar.tsx';
import { Table } from './table.tsx';

const PanelSample = ({ isChosen = false, isDisabled = false }: { isChosen?: boolean; isDisabled?: boolean }) => (
  <Panel isChosen={isChosen} isDisabled={isDisabled} onPress={noop} className="w-280 gap-8 p-14">
    <div className="relative flex shrink-0 items-center gap-10">
      <HelperTile trade="numbers" size="small" />
      <div className="relative flex min-w-0 flex-1 shrink-0 flex-col">
        <span className="text-ui font-semibold leading-140 text-ink">{COPY.panelTitle}</span>
        <span className="text-small leading-140 text-ink-quiet">{COPY.panelSub}</span>
      </div>
    </div>
    <StepBar done={3} of={4} hue="amber" label={COPY.panelSteps} />
  </Panel>
);

const RowSample = ({
  isDisabled = false,
  isChosen = false,
  isUnread = false,
}: {
  isDisabled?: boolean;
  isChosen?: boolean;
  isUnread?: boolean;
}) => {
  const row = (
    <Row
      lead={<HelperTile trade="writing" size="normal" />}
      title={COPY.rowTitle}
      sub={COPY.rowSub}
      isDisabled={isDisabled}
      isChosen={isChosen}
      isUnread={isUnread}
      onPress={noop}
      end={
        <span className="inline-flex shrink-0 text-ink-quiet rtl:-scale-x-100">
          <Icon name="chevron-right" size={16} />
        </span>
      }
      {...(isDisabled ? { className: 'w-420 flex-none' } : {})}
    />
  );
  return isDisabled ? row : <div className="relative flex w-420 shrink-0">{row}</div>;
};

const SmallRowSample = ({ isChosen = false }: { isChosen?: boolean }) => (
  <Row
    size="small"
    isChosen={isChosen}
    lead={
      <span className="flex shrink-0 text-ink-quiet">
        <Icon name="file-text" size={16} />
      </span>
    }
    title={COPY.smallRowTitle}
    end={<span className="text-small leading-140 text-ink-quiet">{COPY.smallRowEnd}</span>}
    onPress={noop}
    className="w-280"
  />
);

const HeaderSegments = () => (
  <div data-part="segments" className="relative flex h-36 shrink-0 gap-2 rounded-button bg-fill p-3">
    <span className="relative flex shrink-0 items-center rounded-chip bg-chosen px-13 text-ui text-ink">
      {COPY.segNow}
    </span>
    <span className="relative flex shrink-0 items-center rounded-chip px-13 text-ui text-ink-quiet">
      {COPY.segNext}
    </span>
    <span className="relative flex shrink-0 items-center rounded-chip px-13 text-ui text-ink-quiet">
      {COPY.segDone}
    </span>
  </div>
);

export const layoutParts: Record<string, Record<string, ComponentType>> = {
  Panel: {
    rest: () => <PanelSample />,
    disabled: () => <PanelSample isDisabled />,
    chosen: () => <PanelSample isChosen />,
  },
  Pane: {
    'middle.rest': () => (
      <Pane label={COPY.paneTitle} className="h-220 w-420">
        <Header title={COPY.paneTitle} sub={COPY.paneSub} className="flex-none" />
        <div className="relative flex shrink-0 flex-col p-22">
          <span className="text-small leading-140 text-ink-quiet">{COPY.paneBody}</span>
        </div>
      </Pane>
    ),
    'side.rest': () => (
      <Pane side label={COPY.sideLabel} className="h-220">
        <h2 className="m-0 text-h3 leading-120 text-ink">{COPY.panelTitle}</h2>
        <p className="m-0 text-small leading-140 text-ink-quiet">{COPY.sideSub}</p>
      </Pane>
    ),
  },
  Header: {
    rest: () => (
      <div className="relative flex w-720 shrink-0">
        <Header
          title={COPY.paneTitle}
          sub={COPY.paneSub}
          actions={
            <>
              <HeaderSegments />
              <Button label={COPY.newTask} kind="primary" />
            </>
          }
        />
      </div>
    ),
    'titleOnly.rest': () => (
      <div className="relative flex w-720 shrink-0">
        <Header title={COPY.library} actions={<Button label={COPY.add} kind="primary" />} />
      </div>
    ),
  },
  Sidebar: {
    'whole.rest': () => (
      <Sidebar
        here="/tasks"
        items={NAV_ITEMS}
        channels={CHANNELS}
        channelsLabel={COPY.channels}
        newChannelLabel={COPY.newChannel}
        helpers={HELPERS}
        helpersLabel={COPY.workingNow}
        account={ACCOUNT}
        searchLabel={COPY.search}
        navLabel={COPY.mainNav}
        className="h-900"
      />
    ),
    'row.rest': () => <SidebarRow icon="list-checks" label={COPY.paneTitle} onPress={noop} className="w-208" />,
    'row.here': () => <SidebarRow icon="list-checks" label={COPY.paneTitle} isHere onPress={noop} className="w-208" />,
    'row.unread': () => (
      <SidebarRow icon="list-checks" label={COPY.paneTitle} count={3} onPress={noop} className="w-208" />
    ),
  },
  Rail: {
    'whole.rest': () => (
      <Rail
        here="/"
        items={NAV_ITEMS}
        channels={CHANNELS}
        channelsLabel={COPY.channels}
        helpers={HELPERS}
        helpersLabel={COPY.workingNow}
        account={ACCOUNT}
        navLabel={COPY.mainNav}
        className="h-900"
      />
    ),
    'row.rest': () => <RailRow icon="list-checks" label={COPY.paneTitle} onPress={noop} />,
    'row.here': () => <RailRow icon="list-checks" label={COPY.paneTitle} isHere onPress={noop} />,
    'row.unread': () => <RailRow icon="list-checks" label={COPY.paneTitle} hasUnread onPress={noop} />,
  },
  SettingsList: {
    rest: () => <SettingsListItem icon="calendar" label={COPY.settingsItem} onPress={noop} className="w-186" />,
    here: () => <SettingsListItem icon="calendar" label={COPY.settingsItem} isHere onPress={noop} className="w-186" />,
  },
  Row: {
    rest: () => <RowSample />,
    disabled: () => <RowSample isDisabled />,
    chosen: () => <RowSample isChosen />,
    unread: () => <RowSample isUnread />,
    'small.rest': () => <SmallRowSample />,
    'small.chosen': () => <SmallRowSample isChosen />,
  },
  Table: {
    rest: () => <Table columns={TABLE_COLUMNS} rows={TABLE_ROWS} className="w-460" />,
    sorted: () => (
      <Table
        columns={TABLE_COLUMNS}
        rows={TABLE_ROWS}
        sort={{ columnId: 'worth', direction: 'desc' }}
        className="w-460"
      />
    ),
    chosen: () => <Table columns={TABLE_COLUMNS} rows={TABLE_ROWS} chosenId="2" className="w-460" />,
    empty: () => (
      <Table
        columns={TABLE_COLUMNS}
        rows={[]}
        emptyTitle={COPY.tableEmptyTitle}
        emptySub={COPY.tableEmptySub}
        className="w-460"
      />
    ),
    loading: () => <Table columns={TABLE_COLUMNS} rows={[]} isLoading className="w-460" />,
  },
};
