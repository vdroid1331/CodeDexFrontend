import { useState } from "react";

import parseChart, { type ChartData } from "../utils/parseChart";

const percent = (part: number) => `${part * 100}%`;
const colorOf = (index: number) => `var(--series-${index + 1})`;

/** Four steps from 0 to a round number above the largest value. */
function toTicks(largest: number) {
  const least = Math.max(largest, 1e-9) / 4;
  const power = 10 ** Math.floor(Math.log10(least));
  const step = [1, 2, 2.5, 3, 4, 5, 10].map((factor) => factor * power).find((step) => step >= least * 0.999)!;
  return [0, 1, 2, 3, 4].map((i) => Number((i * step).toPrecision(6)));
}

function Legend({ items }: { items: string[] }) {
  return (
    <ul className="chart-legend">
      {items.map((text, i) => (
        <li key={text}>
          <span className="chart-key" style={{ background: colorOf(i) }} />
          {text}
        </li>
      ))}
    </ul>
  );
}

/** Bars and lines. Everything is placed in percent, so that the text stays readable on a phone. */
function Plot({ data: { type, unit, labels, series } }: { data: ChartData }) {
  const [shown, setShown] = useState<number | null>(null);
  const ticks = toTicks(Math.max(...series.flatMap(({ values }) => values)));
  const top = ticks[ticks.length - 1];
  const middleOf = (index: number) => (index + 0.5) / labels.length;
  return (
    <div aria-hidden="true">
      {series.length > 1 && <Legend items={series.map(({ name }) => name)} />}
      <p className="ws-muted mb-2 min-h-6 text-sm">
        {shown === null ? (
          // Where there is no room for the values, see ui.css
          type === "bar" && series.length > 1 && <span className="sm:hidden">Tap a group to see its numbers</span>
        ) : (
          <>
            <b className="text-base-content">{labels[shown]}</b> {series.map(({ name, values }) => (series.length > 1 ? `${name} ${values[shown]}${unit}` : `${values[shown]}${unit}`)).join(" · ")}
          </>
        )}
      </p>
      <div className="flex gap-2">
        <div className="chart-axis">
          {ticks.map((tick) => (
            <span key={tick} style={{ bottom: percent(tick / top) }}>
              {tick}
              {unit}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1" onPointerLeave={() => setShown(null)}>
          <div className={`chart-plot ${series.length > 1 ? "has-several" : ""}`}>
            {ticks.map((tick) => (
              <div key={tick} className="chart-line" style={{ bottom: percent(tick / top) }} />
            ))}
            {type === "line" && (
              <svg viewBox="0 0 1 1" preserveAspectRatio="none">
                {series.map(({ name, values }, i) => (
                  <polyline key={name} style={{ stroke: colorOf(i) }} points={values.map((value, j) => `${middleOf(j)},${1 - value / top}`).join(" ")} />
                ))}
              </svg>
            )}
            {labels.map((label, i) => (
              <div key={label} className="chart-band" data-shown={i === shown} style={{ left: percent(i / labels.length), width: percent(1 / labels.length) }} onPointerEnter={() => setShown(i)} onPointerDown={() => setShown(i)}>
                {type === "bar" ? (
                  series.map(({ name, values }, j) => (
                    <div key={name} className="chart-bar" style={{ height: percent(values[i] / top), background: colorOf(j) }}>
                      <span>{values[i]}</span>
                    </div>
                  ))
                ) : (
                  series.map(({ name, values }, j) => (
                    <div key={name} className="chart-dot" style={{ bottom: percent(values[i] / top), background: colorOf(j) }}>
                      {/* Between two lines there may be no room */}
                      <span className={series.some((other) => other.values[i] > values[i]) ? "is-below" : ""}>{values[i]}</span>
                    </div>
                  ))
                )}
              </div>
            ))}
          </div>
          <div className="flex">
            {labels.map((label, i) => (
              <span key={label} className="ws-muted min-w-0 flex-1 break-words px-0.5 pt-1 text-center text-xs" onPointerEnter={() => setShown(i)}>
                {label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Pie({ data: { unit, labels, series } }: { data: ChartData }) {
  const [{ values }] = series;
  const all = values.reduce((sum, value) => sum + value, 0) || 1;
  const at = (part: number) => `${Math.sin(part * 2 * Math.PI)} ${-Math.cos(part * 2 * Math.PI)}`;
  const slices = values.map((value, i) => ({ value, from: values.slice(0, i).reduce((sum, value) => sum + value, 0) / all }));
  return (
    <div className="flex flex-wrap items-center gap-6" aria-hidden="true">
      <svg className="chart-pie" viewBox="-1.02 -1.02 2.04 2.04">
        {slices.map(({ value, from }, i) =>
          value === all ? (
            <circle key={i} r="1" style={{ fill: colorOf(i) }} />
          ) : (
            <path key={i} style={{ fill: colorOf(i) }} d={`M 0 0 L ${at(from)} A 1 1 0 ${value / all > 0.5 ? 1 : 0} 1 ${at(from + value / all)} Z`} />
          ),
        )}
      </svg>
      <Legend items={labels.map((label, i) => `${label} ${values[i]}${unit}`)} />
    </div>
  );
}

/** A ```chart block of a statement. The table below it has the same numbers. */
function Chart({ text }: { text: string }) {
  const data = parseChart(text);
  if (!data) {
    return (
      <pre>
        <code>{text}</code>
      </pre>
    );
  }
  const { type, title, unit, labels, series } = data;
  return (
    <figure className="chart">
      <figcaption className="mb-1 font-semibold">{title}</figcaption>
      {type === "pie" ? <Pie data={data} /> : <Plot data={data} />}
      <details className="mt-3 text-sm">
        <summary className="ws-muted cursor-pointer">Show as a table</summary>
        <table className="mt-2">
          <thead>
            <tr>
              <th scope="col">{title}</th>
              {series.map(({ name }) => (
                <th key={name} scope="col">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {labels.map((label, i) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {series.map(({ name, values }) => (
                  <td key={name}>
                    {values[i]}
                    {unit}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

export default Chart;
