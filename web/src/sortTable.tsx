// A table whose headings sort it: a click sorts by that column, another turns it round. What each
// column sorts by is the table's (`SortColumns`); how, and what the headings say of it, is here.

import { useEffect, useReducer, useRef, useState, type FocusEvent, type ReactNode } from "react";

/** What a table's columns sort by: a number, or words (numbers in them by value); nothing said goes last either way.
 * `first` is the way round a first click gives, where that isn't up (the strongest, the latest). */
export type SortColumns<T, K extends string> = Record<K, { by: (row: T) => number | string | null | undefined; first?: "down" }>;

/** The column a table is sorted by, and which way: "up", the least at the top. */
export interface Sort<K extends string> {
  column: K;
  way: "up" | "down";
}

const words = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/** `rows` as `sort` has them; those it can't tell apart stay as they came. */
export function sortRows<T, K extends string>(rows: T[], columns: SortColumns<T, K>, sort: Sort<K>): T[] {
  const turn = sort.way === "down" ? -1 : 1;
  const blank = (v: unknown) => v === null || v === undefined || v === "";
  return rows
    .map((row) => ({ row, v: columns[sort.column].by(row) }))
    .sort((a, b) => {
      if (blank(a.v) || blank(b.v)) return Number(blank(a.v)) - Number(blank(b.v));
      return turn * (typeof a.v === "number" && typeof b.v === "number" ? a.v - b.v : words.compare(String(a.v), String(b.v)));
    })
    .map((x) => x.row);
}

/** The sort after a click on `column`'s heading. */
export function sortClicked<K extends string>(was: Sort<K>, column: K, columns: SortColumns<never, K>): Sort<K> {
  if (was.column === column) return { column, way: was.way === "up" ? "down" : "up" };
  return { column, way: columns[column].first ?? "up" };
}

/** A table's sort, `start` at first, and what a click on a heading does to it. */
export function useSort<T, K extends string>(columns: SortColumns<T, K>, start: Sort<NoInfer<K>>): { sort: Sort<K>; onSort: (column: K) => void } {
  const [sort, setSort] = useState(start);
  return { sort, onSort: (column) => setSort((was) => sortClicked(was, column, columns)) };
}

/** `rows` in the order of `was` (ids), new ones after them. */
export function inOrderOf<T>(rows: T[], was: (string | number)[], id: (row: T) => string | number): T[] {
  const at = new Map(was.map((x, i) => [x, i]));
  const place = (row: T) => at.get(id(row)) ?? at.size;
  return [...rows].sort((a, b) => place(a) - place(b));
}

/**
 * Sorted rows that don't move under the pointer: while it, or the keyboard's focus, is on the rows, what's measured anew
 * moves none of them. They take their places when it leaves. `list` names what's shown and its sort: another is shown
 * sorted at once. `body` goes on the `<tbody>`.
 */
export function useSteady<T>(rows: T[], id: (row: T) => string | number, list: string) {
  const ref = useRef<HTMLTableSectionElement>(null);
  const was = useRef<{ list: string; ids: (string | number)[] }>({ list, ids: [] });
  const [, left] = useReducer((n: number) => n + 1, 0);
  // (Asked of the page, not kept: a row's button that had the focus can go with its row, and say nothing. The focus a
  // mouse's click leaves behind isn't the keyboard's.)
  const on = ref.current;
  const held = was.current.list === list && !!on && (on.matches(":hover") || !!on.querySelector(":focus-visible"));
  const shown = held ? inOrderOf(rows, was.current.ids, id) : rows;
  useEffect(() => {
    was.current = { list, ids: shown.map(id) };
  });
  const body = {
    ref,
    onPointerLeave: left,
    onBlur: (e: FocusEvent) => void (e.currentTarget.contains(e.relatedTarget) || left()),
  };
  return { rows: shown, body };
}

/** A column's heading that sorts its table (one in a `TableWrap`, which goes back to its top). */
export function SortHead<K extends string>(props: { column: K; sort: Sort<K>; onSort: (column: K) => void; children: ReactNode }) {
  const on = props.sort.column === props.column;
  return (
    <th aria-sort={on ? (props.sort.way === "up" ? "ascending" : "descending") : undefined}>
      <button
        type="button"
        className={`sort-head${on ? ` on ${props.sort.way}` : ""}`}
        onClick={(e) => {
          e.currentTarget.closest(".table-wrap")?.scrollTo({ top: 0 });
          props.onSort(props.column);
        }}
      >
        {props.children}
        <svg viewBox="0 0 10 10" aria-hidden="true">
          <path d="M5 2 9 8H1Z" fill="currentColor" />
        </svg>
      </button>
    </th>
  );
}
