import { useState } from "react";
import { useOutletContext } from "react-router";
import AnalyticsInsights from "../components/AnalyticsInsights.jsx";
import { analyticsPeriods, taskAnalytics } from "../features/tasks/taskAnalytics.js";
import { parseLocalDate } from "../lib/localDate.js";

const dateLabel = new Intl.DateTimeFormat(undefined, { dateStyle: "full" });

function taskCount(count) {
  return `${count} ${count === 1 ? "task" : "tasks"}`;
}

export default function AnalyticsView() {
  const { tasks, analyticsAssistant } = useOutletContext();
  const [period, setPeriod] = useState("week");
  const report = taskAnalytics(tasks, period);
  const rate = report.total ? `${Math.round(report.completed * 100 / report.total)}%` : "—";
  const periodName = analyticsPeriods.find(([value]) => value === period)[1];
  const summary = {
    total: report.total,
    completed: report.completed,
    streak: report.streak,
    daily: report.activity.map(({ count }) => count),
  };

  return (
    <div className="analytics-layout">
      <section className="agenda-panel analytics-activity" aria-labelledby="activity-title">
        <div className="analytics-heading">
          <h2 id="activity-title">Completion activity</h2>
          <div className="analytics-periods" role="group" aria-label="Reporting period">
            {analyticsPeriods.map(([value, label]) => (
              <button
                key={value}
                type="button"
                className="secondary-button"
                aria-pressed={period === value}
                onClick={() => setPeriod(value)}
              >{label}</button>
            ))}
          </div>
        </div>
        <dl className="analytics-metrics">
          <div><dt>Completed {periodName.toLowerCase()}</dt><dd>{report.inPeriod}</dd></div>
          <div><dt>Workspace completion rate</dt><dd>{rate}</dd></div>
          <div><dt>Current streak</dt><dd>{report.streak} {report.streak === 1 ? "day" : "days"}</dd></div>
        </dl>
        {report.inPeriod === 0 && <p>No dated completions in this period.</p>}
        <ol className="analytics-heatmap" aria-label="Completed tasks per day">
          {report.activity.map(({ day, count }) => {
            const description = `${dateLabel.format(parseLocalDate(day))}, ${taskCount(count)} completed`;
            return (
              <li key={day} data-level={Math.min(count, 4)} title={description} aria-label={description}>
                <time dateTime={day} aria-hidden="true">{Number(day.slice(-2))}</time>
                <span aria-hidden="true">{count}</span>
              </li>
            );
          })}
        </ol>
        {report.undated > 0 && <p className="analytics-note">
          {taskCount(report.undated)} completed before dates were tracked count toward workspace progress.
        </p>}
      </section>
      {analyticsAssistant && <AnalyticsInsights
        key={JSON.stringify([period, report.activity[0]?.day, summary])}
        summary={summary}
        generate={analyticsAssistant}
      />}
      <section className="agenda-panel analytics-categories" aria-labelledby="category-report-title">
        <h2 id="category-report-title">Category progress</h2>
        {report.categories.length === 0 ? <p>Add a task to see category progress.</p> : (
          <table>
            <thead><tr><th scope="col">Category</th><th scope="col">{periodName}</th><th scope="col">Completed</th></tr></thead>
            <tbody>
              {report.categories.map(({ name, inPeriod, completed, total }) => (
                <tr key={name}>
                  <th scope="row">{name}</th><td>{inPeriod}</td><td>{completed} of {total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
