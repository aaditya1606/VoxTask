import { Link, useOutletContext } from "react-router";
import TaskFilters from "../components/TaskFilters.jsx";
import TaskList from "../components/TaskList.jsx";
import DailyPlan from "../components/DailyPlan.jsx";
import { boardHours } from "../features/board/boardModel.js";
import { adjacentMonth, agendaTasks, calendarMonth } from "../features/tasks/agendaModel.js";
import { dailyPlanCandidates } from "../features/tasks/dailyPlanModel.js";
import { filterTasks } from "../features/tasks/taskModel.js";
import { isLocalDateKey, localDateKey, parseLocalDate } from "../lib/localDate.js";

const monthLabel = new Intl.DateTimeFormat(undefined, { year: "numeric", month: "long" });
const fullDate = new Intl.DateTimeFormat(undefined, { dateStyle: "full" });
const weekdayName = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const weekdays = Array.from({ length: 7 }, (_, index) => weekdayName.format(new Date(2026, 0, 4 + index, 12)));

function MonthCalendar({ tasks, date, onSelect }) {
  const previous = adjacentMonth(date, -1);
  const next = adjacentMonth(date, 1);
  const today = localDateKey(new Date());
  const dueCounts = new Map();
  for (const task of tasks) {
    if (!task.completed && isLocalDateKey(task.dueDate)) {
      dueCounts.set(task.dueDate, (dueCounts.get(task.dueDate) || 0) + 1);
    }
  }

  return (
    <section className="agenda-panel" aria-labelledby="calendar-title">
      <div className="agenda-calendar-heading">
        <h2 id="calendar-title">{monthLabel.format(parseLocalDate(date))}</h2>
        <div>
          <button type="button" className="secondary-button" onClick={() => onSelect(previous)} disabled={!previous} aria-label="Previous month">‹</button>
          <button type="button" className="secondary-button" onClick={() => onSelect(today)}>Today</button>
          <button type="button" className="secondary-button" onClick={() => onSelect(next)} disabled={!next} aria-label="Next month">›</button>
        </div>
      </div>
      <div className="agenda-calendar">
        {weekdays.map((day) => <span key={day} className="agenda-weekday">{day}</span>)}
        {calendarMonth(date).map((day, index) => {
          if (!day) return <span key={`empty-${index}`} aria-hidden="true" />;
          const count = dueCounts.get(day) || 0;
          const label = fullDate.format(parseLocalDate(day));
          return (
            <button
              key={day}
              type="button"
              aria-label={count ? `${label}, ${count} due ${count === 1 ? "task" : "tasks"}` : label}
              aria-pressed={day === date}
              aria-current={day === today ? "date" : undefined}
              onClick={() => onSelect(day)}
            >
              {Number(day.slice(-2))}
              {count > 0 && <span aria-hidden="true">{count}</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export default function AgendaView() {
  const { tasks, taskListProps, searchQuery, boardCards, date, selectDate, setActiveFilter, agendaAssistant } = useOutletContext();
  const filtered = filterTasks(tasks, taskListProps.activeFilter, searchQuery);
  const groups = agendaTasks(filtered, date);
  const scheduledCards = boardCards.cards.filter((card) => card.date === date);
  const candidates = agendaAssistant?.plan ? dailyPlanCandidates(tasks, date) : null;

  return (
    <div className="agenda-layout">
      <MonthCalendar tasks={filtered} date={date} onSelect={selectDate} />
      <div className="agenda-lists">
        <section className="agenda-panel" aria-labelledby="agenda-day-title">
          <h2 id="agenda-day-title">{fullDate.format(parseLocalDate(date))}</h2>
          {candidates && <DailyPlan key={JSON.stringify([date, candidates])} candidates={candidates} request={agendaAssistant.plan} />}
          {agendaAssistant?.signIn && (
            <button type="button" className="secondary-button" onClick={agendaAssistant.signIn}>Sign in to plan this day</button>
          )}
          <TaskFilters activeFilter={taskListProps.activeFilter} onChange={setActiveFilter} />
          <TaskList {...taskListProps} tasks={groups.selected} emptyMessage="No tasks due on this date." />
          {scheduledCards.length > 0 && (
            <div className="agenda-schedules">
              <h3>Scheduled cards</h3>
              <ul>{scheduledCards.map((card) => (
                <li key={card.name}>{card.name} · {boardHours.find(([value]) => value === card.hour)?.[1] || "Any time"}</li>
              ))}</ul>
              <Link to="/">Open board</Link>
            </div>
          )}
        </section>
        <section className="agenda-panel" aria-labelledby="agenda-overdue-title">
          <h2 id="agenda-overdue-title">Overdue</h2>
          <TaskList {...taskListProps} tasks={groups.overdue} emptyMessage="No other overdue tasks." />
        </section>
        <section className="agenda-panel" aria-labelledby="agenda-upcoming-title">
          <h2 id="agenda-upcoming-title">Upcoming</h2>
          <TaskList {...taskListProps} tasks={groups.upcoming} emptyMessage="No upcoming tasks." />
        </section>
      </div>
    </div>
  );
}
