import { ADMIN_COPY as T } from "@/constants/admin";
import { cn } from "@/lib/cn";

// A1 "New listings · last 30 days": one series, so one hue (the `chart` token, its own validated step per theme:
// 4.3:1 on the light card, 5.8:1 on the dark one) and no legend.
// Marks: columns at most 24px wide with a 4px rounded top, square on the baseline; a zero day draws nothing.
// Scale: a hairline gridline at the busiest day with its value, plus the baseline. Direct labels only where the
// story is (busiest day, today); every other day's value is in its hover tooltip, all of them in the sr-only table.
// Hover: the column under the pointer stays full strength, the others step back.
const fmtDay = (key: string) => new Date(`${key}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" });

export function ListingsChart({ days }: { days: { day: string; count: number }[] }) {
  const max = Math.max(...days.map((d) => d.count));
  const scale = Math.max(1, max);
  const todayIndex = days.length - 1;
  const peakIndex = max > 0 ? days.findIndex((d) => d.count === max) : -1;
  const labelled = new Set([peakIndex, todayIndex].filter((i) => i >= 0 && days[i].count > 0));

  return (
    <figure className="flex flex-col gap-2">
      <div className="relative" aria-hidden>
        {/* Gridline at the top of the scale (the busiest day), value on the left. Recessive: line token, 1px. */}
        {max > 0 && (
          // Centred on the scale top (y = 20px, the plot's top padding), so the line meets the busiest bar exactly.
          <div className="pointer-events-none absolute inset-x-0 top-5 flex -translate-y-1/2 items-center gap-2">
            <span className="type-meta text-muted">{max}</span>
            <span className="h-px flex-1 bg-line" />
          </div>
        )}
        {/* Plot: columns are full-height hit targets (bigger than the bar), the bar sits at the bottom. */}
        <div className="group/plot flex h-[180px] items-end gap-0.5 border-b border-line pt-5 pl-7 sm:h-[220px] sm:gap-1">
          {days.map((d, i) => {
            const height = d.count > 0 ? (d.count / scale) * 100 : 0;
            return (
              <div key={d.day} className="group/col relative flex h-full flex-1 items-end justify-center">
                {labelled.has(i) && (
                  <span
                    className="type-label-s pointer-events-none absolute left-1/2 -translate-x-1/2 text-ink-strong group-hover/col:invisible"
                    style={{ bottom: `calc(${height}% + 4px)` }}
                  >
                    {d.count}
                  </span>
                )}
                <div
                  className={cn(
                    "w-full max-w-6 rounded-t-[4px] bg-chart transition-opacity duration-150",
                    "group-hover/plot:opacity-40 group-hover/col:opacity-100!",
                  )}
                  style={{ height: `${height}%` }}
                />
                {/* Tooltip sits on the hovered bar (replacing its direct label while shown). */}
                <span
                  className="type-meta pointer-events-none absolute left-1/2 z-10 hidden -translate-x-1/2 rounded-sm bg-ink-strong px-2 py-1 whitespace-nowrap text-card group-hover/col:block"
                  style={{ bottom: `calc(${height}% + 6px)` }}
                >
                  {fmtDay(d.day)} · {d.count}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <figcaption className="type-meta flex justify-between pl-7 text-muted" aria-hidden>
        <span>{fmtDay(days[0].day)}</span>
        <span>{T.chartToday}</span>
      </figcaption>
      {/* sr-only on a wrapper, not the table: a <table> ignores the 1px box + overflow:hidden and keeps its full
          height, which (invisibly) stretched the page by ~180px and cut the admin sidebar short. */}
      <div className="sr-only">
        <table>
          <caption>{T.chartCaption}</caption>
          <tbody>
            {days.map((d) => (
              <tr key={d.day}>
                <th scope="row">{fmtDay(d.day)}</th>
                <td>{d.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
