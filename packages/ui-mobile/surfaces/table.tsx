import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { cx } from './classes.ts';
import { Icon } from './icon.tsx';

export type TableColumn = {
  id: string;
  label: string;
  kind?: 'primary' | 'quiet' | 'money' | 'mono';
};

export type TableRow = {
  id: string;
  cells: Readonly<Record<string, ReactNode>>;
};

export type TableSort = {
  columnId: string;
  direction: 'asc' | 'desc';
};

export type TableProps = {
  columns: readonly TableColumn[];
  rows: readonly TableRow[];
  sort?: TableSort;
  chosenId?: string;
  isLoading?: boolean;
  emptyTitle?: string;
  emptySub?: string;
  onSort?: (columnId: string) => void;
  onRow?: (rowId: string) => void;
  className?: string;
};

const LOADING_WIDTHS = ['w-140', 'w-110', 'w-126'] as const;

const widthClass = (index: number): string => (index === 0 ? 'min-w-0 flex-1' : 'w-80 shrink-0');

const cellClass = (column: TableColumn, index: number): string => {
  if (index === 0 || column.kind === 'primary') return cx(widthClass(index), 'text-ui leading-140 text-ink');
  if (column.kind === 'money' || column.kind === 'mono')
    return cx(widthClass(index), 'font-mono text-small leading-140 text-ink');
  return cx(widthClass(index), 'text-ui font-normal leading-140 text-ink-quiet');
};

const TableHeadCell = ({
  column,
  index,
  sort,
  onSort,
}: {
  column: TableColumn;
  index: number;
  sort?: TableSort;
  onSort?: (columnId: string) => void;
}) => {
  const isSorted = sort?.columnId === column.id;
  const label = (
    <>
      <Text
        numberOfLines={1}
        className={cx('shrink-0 text-small font-medium', isSorted ? 'text-ink' : 'text-ink-quiet')}
      >
        {column.label}
      </Text>
      {isSorted ? (
        <Icon name={sort?.direction === 'asc' ? 'chevron-up' : 'chevron-down'} size={13} ink="--color-ink" />
      ) : null}
    </>
  );
  const classes = cx('relative flex flex-row items-center gap-5', widthClass(index));
  return (
    <View className={classes} accessibilityRole="header">
      {onSort ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => onSort(column.id)}
          className="flex flex-row items-center gap-5 focus-ring"
        >
          {label}
        </Pressable>
      ) : (
        label
      )}
    </View>
  );
};

const TableDataRow = ({
  row,
  columns,
  isChosen,
  onRow,
}: {
  row: TableRow;
  columns: readonly TableColumn[];
  isChosen: boolean;
  onRow?: (rowId: string) => void;
}) => {
  const tone = isChosen ? 'bg-fill-strong' : onRow ? 'active:bg-fill' : '';
  const classes = cx('relative flex h-52 shrink-0 flex-row items-center gap-12 border-t border-line px-14', tone);
  const cells = columns.map((column, index) => (
    <Text key={column.id} numberOfLines={1} className={cellClass(column, index)}>
      {row.cells[column.id]}
    </Text>
  ));
  if (onRow) {
    return (
      <Pressable
        testID={`table-row-${row.id}`}
        accessibilityRole="button"
        accessibilityState={{ selected: isChosen }}
        onPress={() => onRow(row.id)}
        className={classes}
      >
        {cells}
      </Pressable>
    );
  }
  return (
    <View testID={`table-row-${row.id}`} className={classes}>
      {cells}
    </View>
  );
};

const TableFrame = ({ className = '', children }: { className?: string; children: ReactNode }) => (
  <View
    testID="panel"
    className={cx(
      'relative flex shrink-0 flex-col overflow-hidden rounded-panel border border-line bg-panel shadow-rest',
      className,
    )}
  >
    {children}
  </View>
);

/** Rows and columns. On the phone two columns fit; the rest wait for a wider page. */
export const Table = ({
  columns,
  rows,
  sort,
  chosenId,
  isLoading = false,
  emptyTitle,
  emptySub,
  onSort,
  onRow,
  className = '',
}: TableProps) => {
  if (!isLoading && rows.length === 0) {
    return (
      <TableFrame className={cx(className, 'items-center gap-4 px-16 py-26')}>
        {emptyTitle ? <Text className="text-row leading-140 text-ink">{emptyTitle}</Text> : null}
        {emptySub ? <Text className="text-small leading-140 text-ink-quiet">{emptySub}</Text> : null}
      </TableFrame>
    );
  }
  return (
    <TableFrame className={className}>
      <View className="relative flex h-40 shrink-0 flex-row items-center gap-12 bg-fill px-14">
        {columns.map((column, index) => (
          <TableHeadCell key={column.id} column={column} index={index} sort={sort} onSort={onSort} />
        ))}
      </View>
      {isLoading
        ? LOADING_WIDTHS.map((width) => (
            <View
              key={width}
              className="relative flex h-52 shrink-0 flex-row items-center gap-12 border-t border-line px-14"
            >
              <View className="min-w-0 flex-1">
                <View className={cx('h-12 rounded-full bg-fill-strong', width)} />
              </View>
            </View>
          ))
        : rows.map((row) => (
            <TableDataRow key={row.id} row={row} columns={columns} isChosen={chosenId === row.id} onRow={onRow} />
          ))}
    </TableFrame>
  );
};
