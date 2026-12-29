/** Splits CSV as the evaluator writes tables. Quoted fields can hold commas, quotes and new lines. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [[]];
  for (const [, quoted, plain, end] of text.trimEnd().matchAll(/(?:"((?:[^"]|"")*)"|([^",\n]*))(,|\n|$)/g)) {
    rows[rows.length - 1].push(quoted !== undefined ? quoted.replaceAll('""', '"') : plain);
    if (end === "\n") rows.push([]);
    else if (end === "") break;
  }
  return rows;
}
