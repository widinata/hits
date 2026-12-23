import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Search, X } from 'lucide-react';

export type SortDirection = 'asc' | 'desc';

export interface TableSortState {
  key: string;
  dir: SortDirection;
}

export interface TableSortOption {
  key: string;
  label: string;
}

export function compareTableValues(
  a: unknown,
  b: unknown,
  dir: SortDirection
): number {
  const aEmpty = a === null || a === undefined || String(a).trim() === '';
  const bEmpty = b === null || b === undefined || String(b).trim() === '';
  if (aEmpty && bEmpty) return 0;
  if (aEmpty) return 1;
  if (bEmpty) return -1;

  let cmp = 0;
  if (typeof a === 'number' && typeof b === 'number') {
    cmp = a - b;
  } else {
    cmp = String(a).localeCompare(String(b), 'id-ID', {
      numeric: true,
      sensitivity: 'base',
    });
  }
  return dir === 'asc' ? cmp : -cmp;
}

export function useTableSortAndSearch<T>(
  rows: readonly T[],
  options: {
    getSearchText: (row: T) => string;
    sortAccessors: Record<string, (row: T) => string | number | null | undefined>;
    defaultSortKey?: string;
    defaultSortDir?: SortDirection;
  }
) {
  const firstKey = options.defaultSortKey ?? Object.keys(options.sortAccessors)[0] ?? '';
  const [searchQuery, setSearchQuery] = useState('');
  const [sortState, setSortState] = useState<TableSortState>({
    key: firstKey,
    dir: options.defaultSortDir ?? 'asc',
  });

  const toggleSort = (key: string) => {
    setSortState((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: 'asc' }
    );
  };

  const setSortKey = (key: string) => {
    setSortState((prev) => ({ key, dir: prev.dir }));
  };

  const toggleSortDir = () => {
    setSortState((prev) => ({
      ...prev,
      dir: prev.dir === 'asc' ? 'desc' : 'asc',
    }));
  };

  const reset = () => {
    setSearchQuery('');
    setSortState({ key: firstKey, dir: options.defaultSortDir ?? 'asc' });
  };

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? rows.filter((row) => options.getSearchText(row).toLowerCase().includes(q))
      : [...rows];
    const accessor = options.sortAccessors[sortState.key];
    if (!accessor) return filtered;
    return filtered.sort((a, b) =>
      compareTableValues(accessor(a), accessor(b), sortState.dir)
    );
  }, [rows, searchQuery, sortState, options.getSearchText, options.sortAccessors]);

  return {
    searchQuery,
    setSearchQuery,
    sortState,
    setSortState,
    setSortKey,
    toggleSort,
    toggleSortDir,
    reset,
    rows: filteredAndSorted,
    totalCount: rows.length,
    filteredCount: filteredAndSorted.length,
  };
}

export interface TableToolbarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  sortKey?: string;
  sortDir?: SortDirection;
  sortOptions?: TableSortOption[];
  onSortKeyChange?: (key: string) => void;
  onToggleSortDir?: () => void;
  filteredCount: number;
  totalCount: number;
  placeholder?: string;
  compact?: boolean;
  onReset?: () => void;
}

export const TableToolbar: React.FC<TableToolbarProps> = ({
  searchQuery,
  onSearchChange,
  sortKey,
  sortDir = 'asc',
  sortOptions = [],
  onSortKeyChange,
  onToggleSortDir,
  filteredCount,
  totalCount,
  placeholder = 'Cari data di tabel...',
  compact = false,
  onReset,
}) => {
  const hasFilter = searchQuery.trim().length > 0;
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 bg-[#FAF8F4]/70 border-b border-[#E7E0D3] ${
        compact ? 'px-3 py-2' : 'px-4 py-2.5'
      }`}
    >
      <div className="relative flex-1 min-w-[180px] max-w-sm">
        <Search
          className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C99A3B]"
        />
        {hasFilter && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Bersihkan pencarian tabel"
            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {sortOptions.length > 0 && onSortKeyChange && (
          <div className="inline-flex items-center gap-1.5">
            <label className="text-[11px] font-medium text-slate-500 hidden sm:inline">
              Urutkan:
            </label>
            <select
              value={sortKey}
              onChange={(e) => onSortKeyChange(e.target.value)}
              aria-label="Pilih kolom urutan"
              className="px-2 py-1 text-xs bg-white border border-[#D8CEBC] rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#C99A3B]"
            >
              {sortOptions.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}
        {onToggleSortDir && (
          <button
            type="button"
            onClick={onToggleSortDir}
            title={
              sortDir === 'asc'
                ? 'Urutan Naik (Ascending). Klik untuk ubah ke Menurun.'
                : 'Urutan Turun (Descending). Klik untuk ubah ke Menaik.'
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-white border border-[#D8CEBC] hover:bg-slate-50 text-[#112238] rounded-lg cursor-pointer"
          >
            {sortDir === 'asc' ? (
              <ArrowUp className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            ) : (
              <ArrowDown className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
            )}
            <span>{sortDir === 'asc' ? 'ASC' : 'DESC'}</span>
          </button>
        )}
        <span className="text-[11px] font-mono text-slate-500 tabular-nums whitespace-nowrap">
          {filteredCount}/{totalCount}
        </span>
        <span className="md:hidden text-[10px] font-medium text-slate-500 bg-white border border-[#E7E0D3] rounded px-1.5 py-0.5 whitespace-nowrap">
          Geser tabel ↔
        </span>
        {hasFilter && (onReset ? (
          <button
            type="button"
            onClick={onReset}
            className="text-[11px] font-semibold text-rose-700 hover:underline cursor-pointer"
          >
            Reset
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="text-[11px] font-semibold text-rose-700 hover:underline cursor-pointer"
          >
            Reset
          </button>
        ))}
      </div>
    </div>
  );
};

export interface SortableThProps {
  label: string;
  sortKey: string;
  activeSortKey: string;
  sortDir: SortDirection;
  onSort: (key: string) => void;
  className?: string;
  align?: 'left' | 'center' | 'right';
}

export const SortableTh: React.FC<SortableThProps> = ({
  label,
  sortKey,
  activeSortKey,
  sortDir,
  onSort,
  className = '',
  align = 'left',
}) => {
  const isActive = activeSortKey === sortKey;
  const alignClass =
    align === 'right'
      ? 'justify-end text-right'
      : align === 'center'
      ? 'justify-center text-center'
      : 'justify-start text-left';
  return (
    <th
      scope="col"
      aria-sort={isActive ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
      className={className}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-1 w-full hover:text-[#112238] cursor-pointer select-none ${alignClass}`}
      >
        <span>{label}</span>
        {isActive ? (
          sortDir === 'asc' ? (
            <ArrowUp className="w-3 h-3 text-emerald-700 shrink-0" aria-hidden="true" />
          ) : (
            <ArrowDown className="w-3 h-3 text-amber-700 shrink-0" aria-hidden="true" />
          )
        ) : (
          <ArrowUpDown className="w-3 h-3 text-slate-300 shrink-0" aria-hidden="true" />
        )}
      </button>
    </th>
  );
};
