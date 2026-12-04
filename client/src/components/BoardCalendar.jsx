import { useEffect, useRef } from "react";
import { boardDays, boardHours, localDateKey } from "../features/board/boardModel.js";

const dayLabel = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const monthLabel = new Intl.DateTimeFormat(undefined, { month: "short" });
const fullDate = new Intl.DateTimeFormat(undefined, { dateStyle: "full" });

export function DateStrip({ start, selected, onSelect }) {
  const strip = useRef(null);
  const selectedButton = useRef(null);

  useEffect(() => {
    const scroller = strip.current;
    const active = selectedButton.current;
    if (!scroller || !active) return;

    const viewport = scroller.getBoundingClientRect();
    const cell = active.getBoundingClientRect();
    if (cell.left < viewport.left) scroller.scrollLeft += cell.left - viewport.left - 4;
    else if (cell.right > viewport.right) scroller.scrollLeft += cell.right - viewport.right + 4;
  }, [start, selected]);

  return (
    <div ref={strip} className="date-strip" role="group" aria-label="Board dates">
      {boardDays(start).map((date, index) => {
        const key = localDateKey(date);
        return (
          <button
            key={key}
            ref={key === selected ? selectedButton : null}
            type="button"
            className="date-cell"
            aria-label={fullDate.format(date)}
            aria-pressed={key === selected}
            onClick={() => onSelect(key)}
          >
            <span>{dayLabel.format(date)}</span>
            <strong>{date.getDate()}</strong>
            {(index === 0 || date.getDate() === 1) && <span>{monthLabel.format(date)}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function TimeRail({ hour, onSelect }) {
  return (
    <aside className="time-rail" aria-label="Filter board by time">
      <button className="time-all" type="button" aria-pressed={!hour} onClick={() => onSelect("")}>
        All time
      </button>
      <div className="time-slots" role="group" aria-label="Hours of the day">
        {boardHours.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={value === hour}
            onClick={() => onSelect(value === hour ? "" : value)}
          >
            {label}
          </button>
        ))}
      </div>
    </aside>
  );
}
