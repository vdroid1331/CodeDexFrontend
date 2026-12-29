import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";

import type { Page } from "../../api/admin";
import Dialog from "../../components/Dialog";
import Pagination from "../../components/Pagination";
import { Empty, Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";
import { fullTime, timeAgo } from "../../utils/format";

type TableProps<T> = {
  query: UseQueryResult<Page<T>>;
  page: number;
  /** Without it, the pages are links */
  onChangePage?: (page: number) => void;
  /** What the rows are, such as "users" */
  name: [one: string, many: string];
  empty: string;
  columns: string[];
  /** Returns a <tr> */
  row: (item: T, index: number) => ReactNode;
};

/** One page of a list, with everything that can happen while it loads. */
export function Table<T>({ query, page, onChangePage, name, empty, columns, row }: TableProps<T>) {
  const { data, error, isPlaceholderData, refetch } = query;
  if (!data) return error ? <Failure error={error} onRetry={refetch} /> : <Loading rows={6} />;
  const { items, pagination } = data;
  return (
    <div className={isPlaceholderData ? "opacity-50" : ""} aria-busy={isPlaceholderData}>
      <p className="ws-muted mb-2 text-sm" role="status">
        {pagination.total.toLocaleString("en")} {name[pagination.total === 1 ? 0 : 1]}
      </p>
      {items.length > 0 ? (
        <div className="table-box">
          <table className="table table-sm">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column} scope="col">
                    {column || <span className="sr-only">Actions</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>{items.map(row)}</tbody>
          </table>
        </div>
      ) : (
        <Empty text={pagination.total > 0 ? "There is nothing on this page." : empty} />
      )}
      <Pagination page={page} totalPages={pagination.totalPages} onChange={onChangePage} />
    </div>
  );
}

type SelectProps = { label: string; value: string | undefined; any: string; options: { value: string; name: string }[]; onChange: (value: string) => void };

export function FilterSelect({ label, value, any, options, onChange }: SelectProps) {
  return (
    <select className="select select-bordered select-sm" aria-label={label} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
      <option value="">{any}</option>
      {options.map(({ value, name }) => (
        <option key={value} value={value}>
          {name}
        </option>
      ))}
    </select>
  );
}

/** Searches when Enter is pressed. */
export function FilterText({ label, value, onSearch }: { label: string; value: string; onSearch: (value: string) => void }) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(String(new FormData(event.currentTarget).get("text")).trim());
      }}
    >
      {/* A new one when the address changes, such as with the back button */}
      <input key={value} name="text" type="search" className="input input-bordered input-sm w-48" placeholder={label} aria-label={label} defaultValue={value} maxLength={200} />
    </form>
  );
}

/** A filter that was set by a link, or by a search. */
export function FilterChip({ children, onClear }: { children: ReactNode; onClear: () => void }) {
  return (
    <button className="btn btn-sm" onClick={onClear} title="Remove this filter">
      {children} <span aria-hidden="true">×</span>
    </button>
  );
}

const isDate = (text: string) => text !== "" && !Number.isNaN(Date.parse(text));
/** Days as the user sees them, up to the end of the last one. The address has the exact times. */
export function DateFilters({ from, to, onChange }: { from: string; to: string; onChange: (changes: Record<string, string>) => void }) {
  const fields = [
    { name: "from", label: "From", value: from, offset: 0 },
    { name: "to", label: "to", value: to, offset: 1 },
  ];
  return (
    <div className="flex items-center gap-2 text-sm">
      {fields.map(({ name, label, value, offset }) => (
        <label key={name} className="flex items-center gap-2">
          {label}
          <input
            type="date"
            className="input input-bordered input-sm w-36"
            value={isDate(value) ? new Date(Date.parse(value) - offset).toLocaleDateString("sv") : ""}
            onChange={(e) => {
              const date = e.target.value ? new Date(`${e.target.value}T00:00`) : null;
              date?.setDate(date.getDate() + offset);
              onChange({ [name]: date?.toISOString() ?? "" });
            }}
          />
        </label>
      ))}
    </div>
  );
}

export function Time({ date }: { date: string }) {
  return (
    <time dateTime={date} title={fullTime(date)}>
      {timeAgo(date)}
    </time>
  );
}

export function ErrorText({ children }: { children: string }) {
  return (
    <p role="alert" className="text-sm text-error empty:hidden">
      {children}
    </p>
  );
}

type ConfirmProps = { title: string; confirm: string; isDangerous?: boolean; disabled?: boolean; onConfirm: () => Promise<unknown>; onClose: () => void; children?: ReactNode };

/** Asks before something happens, and closes once it worked. */
export function ConfirmDialog({ title, confirm, isDangerous, disabled, onConfirm, onClose, children }: ConfirmProps) {
  const { run, isBusy, error } = useAction();
  return (
    <Dialog title={title} onClose={onClose}>
      {children}
      <ErrorText>{error}</ErrorText>
      <div className="flex justify-end gap-2">
        <button className="btn btn-sm" onClick={onClose}>
          Cancel
        </button>
        <button className={`btn btn-sm ${isDangerous ? "btn-error" : "btn-primary"}`} disabled={disabled || isBusy} onClick={async () => (await run(onConfirm)) && onClose()}>
          {isBusy && <span className="loading loading-spinner loading-xs" />}
          {confirm}
        </button>
      </div>
    </Dialog>
  );
}
