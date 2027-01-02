import type { ComponentType } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Bar } from './bar.tsx';
import { Dialog } from './dialog.tsx';
import {
  COPY,
  noop,
  PHONE_BUTTON_CLASS,
  PHONE_DANGER_CLASS,
  PHONE_ICON_BUTTON_CLASS,
  PHONE_PRIMARY_CLASS,
  SHEET_ACTIONS,
  TABLE_COLUMNS,
  TABLE_ROWS,
} from './drawn-data.ts';
import { Empty } from './empty.tsx';
import { HelperTile } from './figure.tsx';
import { Icon } from './icon.tsx';
import { Notice } from './notice.tsx';
import { Panel } from './panel.tsx';
import { Progress } from './progress.tsx';
import { Row } from './row.tsx';
import { Sheet } from './sheet.tsx';
import { Skeleton } from './skeleton.tsx';
import { Spent } from './spent.tsx';
import { Step } from './step.tsx';
import { StepBar } from './step-bar.tsx';
import { Table } from './table.tsx';
import { Tabs } from './tabs.tsx';
import { Toast } from './toast.tsx';

const noopPress = noop;

export const PhoneButton = ({
  label,
  className,
  textClass,
}: {
  label: string;
  className: string;
  textClass: string;
}) => (
  <Pressable accessibilityRole="button" onPress={noopPress} className={className}>
    <Text className={textClass}>{label}</Text>
  </Pressable>
);

const ChevronEnd = () => (
  <View className="relative flex shrink-0 flex-row items-center">
    <Icon name="chevron-right" size={16} ink="--color-ink-quiet" />
  </View>
);

const PanelSample = ({
  isPressed = false,
  isFocused = false,
  isChosen = false,
  isDisabled = false,
}: {
  isPressed?: boolean;
  isFocused?: boolean;
  isChosen?: boolean;
  isDisabled?: boolean;
}) => (
  <Panel
    isChosen={isChosen}
    isDisabled={isDisabled}
    isPressed={isPressed}
    isFocused={isFocused}
    onPress={noopPress}
    className="w-270 gap-8 p-14"
  >
    <View className="relative flex shrink-0 flex-row items-center gap-10">
      <HelperTile trade="numbers" size="normal" />
      <View className="relative flex min-w-0 flex-1 shrink-0 flex-col">
        <Text className="text-ui font-semibold leading-140 text-ink">{COPY.panelTitle}</Text>
        <Text className="text-small leading-140 text-ink-quiet">{COPY.panelSub}</Text>
      </View>
    </View>
    <StepBar done={3} of={4} hue="amber" label={COPY.panelSteps} />
  </Panel>
);

const BarMoreButton = () => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={COPY.more}
    onPress={noopPress}
    className={PHONE_ICON_BUTTON_CLASS}
  >
    <Icon name="ellipsis" size={20} ink="--color-ink" />
  </Pressable>
);

const BarSample = ({ titleOnly = false }: { titleOnly?: boolean }) => (
  <Bar
    title={titleOnly ? COPY.barOnlyTitle : COPY.barTitle}
    sub={titleOnly ? undefined : COPY.barSub}
    back="/library"
    onBack={noopPress}
    actions={titleOnly ? undefined : <BarMoreButton />}
    className="w-390"
  />
);

const TabsSample = ({ here, unread, focused }: { here: string; unread?: boolean; focused?: 'tasks' }) => (
  <View className="relative flex h-84 w-390 shrink-0 flex-col">
    <Tabs here={here} unread={unread ?? false} focused={focused} onGo={noopPress} />
  </View>
);

const RowSample = ({
  isDisabled = false,
  isChosen = false,
  isUnread = false,
  isPressed = false,
  isFocused = false,
}: {
  isDisabled?: boolean;
  isChosen?: boolean;
  isUnread?: boolean;
  isPressed?: boolean;
  isFocused?: boolean;
}) => (
  <View className="relative flex w-358 shrink-0 flex-row">
    <Row
      lead={<HelperTile trade="writing" size="lead" />}
      title={COPY.rowTitle}
      sub={COPY.rowSub}
      isDisabled={isDisabled}
      isChosen={isChosen}
      isUnread={isUnread}
      isPressed={isPressed}
      isFocused={isFocused}
      onPress={noopPress}
      end={<ChevronEnd />}
    />
  </View>
);

const SmallRowSample = ({ isChosen = false }: { isChosen?: boolean }) => (
  <Row
    size="small"
    isChosen={isChosen}
    lead={
      <View className="relative flex shrink-0 flex-row items-center">
        <Icon name="file-text" size={16} ink="--color-ink-quiet" />
      </View>
    }
    title={COPY.smallRowTitle}
    end={<Text className="text-small leading-140 text-ink-quiet">{COPY.smallRowEnd}</Text>}
    onPress={noopPress}
    className="w-358"
  />
);

const SheetBody = () => {
  const rows = SHEET_ACTIONS.map((item) => (
    <View key={item.icon} className="relative flex h-48 shrink-0 flex-row items-center gap-14">
      <Icon name={item.icon} size={20} ink="--color-ink-soft" />
      <Text className="min-w-0 flex-1 text-lead font-medium leading-140 text-ink">{item.label}</Text>
    </View>
  ));
  return <>{rows}</>;
};

const SheetOpen = () => (
  <View className="relative flex w-390 shrink-0 flex-col">
    <Sheet title={COPY.sheetTitle} onClose={noopPress}>
      <SheetBody />
    </Sheet>
  </View>
);

const SheetDragging = () => (
  <View className="relative flex h-190 w-390 shrink-0 flex-col overflow-hidden bg-scrim pt-60">
    <Sheet title={COPY.sheetTitle} onClose={noopPress}>
      <SheetBody />
    </Sheet>
  </View>
);

const DialogOpen = () => (
  <Dialog
    title={COPY.dialogTitle}
    onClose={noopPress}
    actions={
      <>
        <PhoneButton label={COPY.keepIt} className={PHONE_BUTTON_CLASS} textClass="text-ui font-semibold text-ink" />
        <PhoneButton label={COPY.del} className={PHONE_DANGER_CLASS} textClass="text-ui font-semibold text-bad" />
      </>
    }
  >
    <Text className="text-body leading-150 text-ink-soft">{COPY.dialogBody}</Text>
  </Dialog>
);

const SpentStopped = () => (
  <Spent
    spent={2}
    limit={2}
    state="stopped"
    title={COPY.stoppedTitle}
    amountText={COPY.spentFull}
    actions={
      <>
        <PhoneButton label={COPY.allowMore} className={PHONE_BUTTON_CLASS} textClass="text-ui font-semibold text-ink" />
        <PhoneButton label={COPY.leaveIt} className={PHONE_BUTTON_CLASS} textClass="text-ui font-semibold text-ink" />
      </>
    }
    className="w-358"
  />
);

const EmptyAction = () => (
  <PhoneButton label={COPY.addFile} className={PHONE_PRIMARY_CLASS} textClass="text-ui font-semibold text-on-ink" />
);

export const surfaceParts: Record<string, Record<string, ComponentType>> = {
  Panel: {
    rest: () => <PanelSample />,
    pressed: () => <PanelSample isPressed />,
    focus: () => <PanelSample isFocused />,
    disabled: () => <PanelSample isDisabled />,
    chosen: () => <PanelSample isChosen />,
  },
  Bar: {
    rest: () => <BarSample />,
    'titleOnly.rest': () => <BarSample titleOnly />,
  },
  Tabs: {
    rest: () => <TabsSample here="/library" />,
    here: () => <TabsSample here="/tasks" />,
    focus: () => <TabsSample here="/library" focused="tasks" />,
    unread: () => <TabsSample here="/today" unread />,
  },
  Row: {
    rest: () => <RowSample />,
    pressed: () => <RowSample isPressed />,
    focus: () => <RowSample isFocused />,
    disabled: () => <RowSample isDisabled />,
    chosen: () => <RowSample isChosen />,
    unread: () => <RowSample isUnread />,
    'small.rest': () => <SmallRowSample />,
    'small.chosen': () => <SmallRowSample isChosen />,
  },
  Table: {
    rest: () => <Table columns={TABLE_COLUMNS} rows={TABLE_ROWS} onRow={noopPress} className="w-358" />,
    sorted: () => (
      <Table
        columns={TABLE_COLUMNS}
        rows={TABLE_ROWS}
        sort={{ columnId: 'worth', direction: 'desc' }}
        onRow={noopPress}
        className="w-358"
      />
    ),
    chosen: () => <Table columns={TABLE_COLUMNS} rows={TABLE_ROWS} chosenId="2" onRow={noopPress} className="w-358" />,
    empty: () => (
      <Table
        columns={TABLE_COLUMNS}
        rows={[]}
        emptyTitle={COPY.tableEmptyTitle}
        emptySub={COPY.tableEmptySub}
        className="w-358"
      />
    ),
    loading: () => <Table columns={TABLE_COLUMNS} rows={[]} isLoading className="w-358" />,
  },
  Sheet: {
    open: () => <SheetOpen />,
    dragging: () => <SheetDragging />,
    closed: () => null,
  },
  Dialog: {
    open: () => <DialogOpen />,
    closed: () => null,
  },
  Toast: {
    'undo.in': () => <Toast text={COPY.toastDeleted} undoLabel={COPY.undo} onUndo={noopPress} className="w-358" />,
    in: () => <Toast text={COPY.toastSaved} className="w-358" />,
    out: () => null,
  },
  Step: {
    done: () => <Step state="done" hue="amber" title={COPY.stepDoneTitle} sub={COPY.stepDoneSub} className="w-358" />,
    now: () => <Step state="now" hue="amber" title={COPY.stepNowTitle} sub={COPY.stepNowSub} className="w-358" />,
    next: () => <Step state="next" hue="amber" title={COPY.stepNextTitle} className="w-358" />,
    stopped: () => (
      <Step state="stopped" hue="coral" title={COPY.stepStoppedTitle} sub={COPY.stepStoppedSub} className="w-358" />
    ),
  },
  StepBar: {
    working: () => <StepBar done={2} of={4} hue="sky" label={COPY.stepBar2} className="w-326" />,
    asOf: () => <StepBar done={2} of={4} hue="sky" state="asOf" label={COPY.stepBar2} className="w-326" />,
    done: () => <StepBar done={4} of={4} hue="mint" state="done" label={COPY.stepBar4} className="w-326" />,
  },
  Progress: {
    rest: () => <Progress value={42} of={100} label={COPY.progress42} className="w-326" />,
    'hue.rest': () => <Progress value={42} of={100} hue="sky" label={COPY.progress42} className="w-326" />,
    near: () => <Progress value={84} of={100} label={COPY.progress84} className="w-326" />,
    full: () => <Progress value={100} of={100} label={COPY.progress100} className="w-326" />,
  },
  Spent: {
    rest: () => (
      <Spent
        spent={0.42}
        limit={2}
        title={COPY.spentLabel}
        amountText={COPY.spentRest}
        note={COPY.spentNote}
        className="w-358"
      />
    ),
    near: () => (
      <Spent
        spent={1.64}
        limit={2}
        title={COPY.spentLabel}
        amountText={COPY.spentNear}
        note={COPY.spentNote}
        className="w-358"
      />
    ),
    stopped: SpentStopped,
  },
  Empty: {
    rest: () => (
      <Empty face="people" title={COPY.emptyTitle} text={COPY.emptyText} action={<EmptyAction />} className="w-358" />
    ),
  },
  Skeleton: {
    'rows.in': () => <Skeleton shape="rows" delayMs={0} className="w-358" />,
    'cards.in': () => <Skeleton shape="cards" delayMs={0} className="w-358" />,
    'text.in': () => <Skeleton shape="text" delayMs={0} className="w-358" />,
  },
  Notice: {
    info: () => (
      <Notice tone="info" text={COPY.noticeNew} actionLabel={COPY.loadIt} onAction={noopPress} className="w-358" />
    ),
    waiting: () => <Notice tone="waiting" text={COPY.noticeOffline} className="w-358" />,
    bad: () => (
      <Notice tone="bad" text={COPY.noticeBad} actionLabel={COPY.fixIt} onAction={noopPress} className="w-358" />
    ),
  },
};
