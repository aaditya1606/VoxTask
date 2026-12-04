import { useOutletContext } from "react-router";
import TaskFilters from "../components/TaskFilters.jsx";
import TaskList from "../components/TaskList.jsx";
import { filterTasks, sortTasks } from "../features/tasks/taskModel.js";

export default function TasksView() {
  const { tasks, taskListProps, searchQuery, setActiveFilter, taskSort, setTaskSort } = useOutletContext();
  const visibleTasks = sortTasks(filterTasks(tasks, taskListProps.activeFilter, searchQuery), taskSort);
  return (
    <section className="all-tasks-panel" aria-labelledby="all-tasks-title">
      <h2 id="all-tasks-title">Your tasks</h2>
      <div className="task-list-controls">
        <TaskFilters activeFilter={taskListProps.activeFilter} onChange={setActiveFilter} />
        <label className="task-sort">
          Sort by
          <select aria-label="Sort tasks" value={taskSort} onChange={(event) => setTaskSort(event.target.value)}>
            <option value="default">Default order</option>
            <option value="due">Due date</option>
            <option value="priority">Priority</option>
            <option value="title">Title</option>
          </select>
        </label>
      </div>
      <TaskList
        {...taskListProps}
        tasks={visibleTasks}
        hasTasks={tasks.length > 0}
        emptyMessage={searchQuery.trim() ? "No tasks match your search." : undefined}
      />
    </section>
  );
}
