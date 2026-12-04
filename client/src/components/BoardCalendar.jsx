import { boardDays, boardHours, localDateKey } from "../features/board/boardModel.js";

const dayLabel = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const fullDate = new Intl.DateTimeFormat(undefined, { dateStyle: "full" });

export function DateStrip({ start, selected, onSelect }) {
  return (
    <div className="date-strip" role="group" aria-label="Board dates">
      {boardDays(start).map((date) => {
        const key = localDateKey(date);
        return (
          <button
            key={key}
            type="button"
            className="date-cell"
            aria-label={fullDate.format(date)}
            aria-pressed={key === selected}
            onClick={() => onSelect(key)}
          >
            <span>{dayLabel.format(date)}</span>
            <strong>{date.getDate()}</strong>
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
