import type { ReactNode } from 'react';
import { Icon } from '../controls/index.ts';
import { FOCUS_RING } from './focus.ts';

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

const isWide = (column: TableColumn, index: number): boolean => index === 0 || column.kind === 'primary';

const cellClass = (column: TableColumn, index: number): string => {
  const hideNarrow = index >= 2 ? 'max-narrow:hidden' : '';
  if (isWide(column, index)) {
    return `min-w-0 flex-1 truncate text-ui leading-140 text-ink ${hideNarrow}`.trim();
  }
  if (column.kind === 'money' || column.kind === 'mono') {
    return `w-90 shrink-0 truncate font-mono text-small leading-140 text-ink ${hideNarrow}`.trim();
  }
  return `w-90 shrink-0 truncate text-ui font-normal leading-140 text-ink-quiet ${hideNarrow}`.trim();
};

const headClass = (column: TableColumn, index: number, isSorted: boolean): string => {
  const width = isWide(column, index) ? 'min-w-0 flex-1' : 'w-90 shrink-0';
  const hideNarrow = index >= 2 ? 'max-narrow:hidden' : '';
  const color = isSorted ? 'text-ink' : 'text-ink-quiet';
  return `relative flex items-center gap-5 p-0 text-start text-small font-medium ${width} ${color} ${hideNarrow}`.trim();
};

const sortAttr = (isSorted: boolean, sort?: TableSort): 'ascending' | 'descending' | 'none' => {
  if (!isSorted) return 'none';
  return sort?.direction === 'asc' ? 'ascending' : 'descending';
};

const TableHeaderCell = ({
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
  const icon = sort?.direction === 'asc' ? 'chevron-up' : 'chevron-down';
  const content = (
    <>
      <span className="truncate">{column.label}</span>
      {isSorted ? <Icon name={icon} size={13} /> : null}
    </>
  );
  return (
    <th scope="col" aria-sort={sortAttr(isSorted, sort)} className={headClass(column, index, isSorted)}>
      {onSort ? (
        <button
          type="button"
          onClick={() => onSort(column.id)}
          className={`flex items-center gap-5 rounded-mark text-start ${FOCUS_RING}`}
        >
          {content}
        </button>
      ) : (
        content
      )}
    </th>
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
  const tone = isChosen ? 'bg-fill-strong' : onRow ? `hover:bg-fill cursor-pointer ${FOCUS_RING}` : '';
  const rowClasses =
    `relative flex h-44 shrink-0 items-center gap-12 border-t border-line px-14 text-start transition-colors time-leave ease-press ${tone}`.trim();
  const handleKey = (event: React.KeyboardEvent) => {
    if (onRow && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      onRow(row.id);
    }
  };
  return (
    <tr
      aria-selected={isChosen || undefined}
      tabIndex={onRow ? 0 : undefined}
      onClick={onRow ? () => onRow(row.id) : undefined}
      onKeyDown={onRow ? handleKey : undefined}
      className={rowClasses}
    >
      {columns.map((column, index) => (
        <td key={column.id} className={`p-0 ${cellClass(column, index)}`}>
          {row.cells[column.id]}
        </td>
      ))}
    </tr>
  );
};

/** Rows and columns. On a narrow page the last columns go first. */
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
  const frame =
    `relative flex shrink-0 flex-col overflow-hidden rounded-panel border border-line bg-panel shadow-rest ${className}`.trim();

  if (!isLoading && rows.length === 0) {
    return (
      <div data-part="panel" className={`${frame} items-center gap-4 px-16 py-26`}>
        {emptyTitle ? <span className="text-row leading-140 text-ink">{emptyTitle}</span> : null}
        {emptySub ? <span className="text-small leading-140 text-ink-quiet">{emptySub}</span> : null}
      </div>
    );
  }

  return (
    <table data-part="panel" className={`border-collapse ${frame}`}>
      <thead className="flex flex-col">
        <tr className="relative flex h-40 shrink-0 items-center gap-12 bg-fill px-14">
          {columns.map((column, index) => (
            <TableHeaderCell
              key={column.id}
              column={column}
              index={index}
              {...(sort ? { sort } : {})}
              {...(onSort ? { onSort } : {})}
            />
          ))}
        </tr>
      </thead>
      <tbody className="flex flex-col">
        {isLoading
          ? LOADING_WIDTHS.map((width) => (
              <tr key={width} className="relative flex h-44 shrink-0 items-center gap-12 border-t border-line px-14">
                <td className="min-w-0 flex-1 p-0">
                  <div className={`h-12 animate-wait rounded-full bg-fill-strong ${width}`} />
                </td>
              </tr>
            ))
          : rows.map((row) => (
              <TableDataRow
                key={row.id}
                row={row}
                columns={columns}
                isChosen={chosenId === row.id}
                {...(onRow ? { onRow } : {})}
              />
            ))}
      </tbody>
    </table>
  );
};
