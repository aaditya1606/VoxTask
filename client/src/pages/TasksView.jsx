import { useOutletContext } from "react-router";
import TaskFilters from "../components/TaskFilters.jsx";
import TaskList from "../components/TaskList.jsx";
import { filterTasks } from "../features/tasks/taskModel.js";

export default function TasksView() {
  const { tasks, taskListProps, searchQuery, setActiveFilter } = useOutletContext();
  return (
    <section className="all-tasks-panel" aria-labelledby="all-tasks-title">
      <h2 id="all-tasks-title">Your tasks</h2>
      <TaskFilters activeFilter={taskListProps.activeFilter} onChange={setActiveFilter} />
      <TaskList
        {...taskListProps}
        tasks={filterTasks(tasks, taskListProps.activeFilter, searchQuery)}
        hasTasks={tasks.length > 0}
        emptyMessage={searchQuery.trim() ? "No tasks match your search." : undefined}
      />
    </section>
  );
}
