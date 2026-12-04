export default function TaskProgress({ tasks }) {
  const total = tasks.length;
  const completed = tasks.filter((task) => task.completed).length;

  return (
    <section className="task-progress" aria-labelledby="progress-title">
      <h2 id="progress-title">Task progress</h2>
      <p>{completed} of {total} tasks completed</p>
      <progress aria-label="Tasks completed" value={completed} max={total || 1} />
      <dl>
        <div><dt>Completed</dt><dd>{completed}</dd></div>
        <div><dt>Pending</dt><dd>{total - completed}</dd></div>
      </dl>
    </section>
  );
}
