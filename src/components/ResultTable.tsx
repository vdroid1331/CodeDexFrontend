import { parseCsv } from "../utils/csv";

const MAX_ROWS = 100;

/** What a solution found, as a table. */
function ResultTable({ name, csv, tone }: { name: string; csv: string; tone?: "good" | "bad" }) {
  const [columns, ...rows] = parseCsv(csv);
  return (
    <div className="mb-3">
      <div className="ws-label">{name}</div>
      {csv.trim() === "" ? (
        <pre className={`ws-block ${tone ? `ws-${tone}` : ""}`}>
          <span className="ws-muted">(no table)</span>
        </pre>
      ) : (
        <div className={`result-table ${tone ? `ws-${tone}` : ""}`}>
          <table aria-label={name}>
            <thead>
              <tr>
                {columns.map((column, i) => (
                  <th key={i}>{column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, MAX_ROWS).map((row, i) => (
                <tr key={i}>
                  {row.map((value, j) => (
                    <td key={j} className={value === "NULL" ? "ws-muted" : undefined}>
                      {value}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className="ws-muted">No rows</p>}
          {rows.length > MAX_ROWS && <p className="ws-muted">And {(rows.length - MAX_ROWS).toLocaleString("en")} more rows</p>}
        </div>
      )}
    </div>
  );
}

export default ResultTable;
