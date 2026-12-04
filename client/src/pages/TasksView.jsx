import { useOutletContext } from "react-router";
import TaskFilters from "../components/TaskFilters.jsx";
import TaskList from "../components/TaskList.jsx";
import { filterTaskDetails, filterTasks, sortTasks, taskPriorities } from "../features/tasks/taskModel.js";

export default function TasksView() {
  const {
    tasks, taskListProps, searchQuery, setActiveFilter, taskSort, setTaskSort, taskFilters, setTaskFilters,
  } = useOutletContext();
  const byStatusAndSearch = filterTasks(tasks, taskListProps.activeFilter, searchQuery);
  const visibleTasks = sortTasks(filterTaskDetails(byStatusAndSearch, taskFilters), taskSort);
  const detailsFiltered = Boolean(taskFilters.priority || taskFilters.due);
  const anyFilterApplied = detailsFiltered || taskListProps.activeFilter !== "all";

  function clearFilters() {
    document.getElementById("priority-filter")?.focus();
    setTaskFilters({ priority: "", due: "" });
    setActiveFilter("all");
  }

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
      <div className="task-detail-filters" role="group" aria-label="Priority and due date filters">
        <label>
          Priority
          <select
            id="priority-filter"
            aria-label="Filter by priority"
            value={taskFilters.priority}
            onChange={(event) => setTaskFilters({ ...taskFilters, priority: event.target.value })}
          >
            <option value="">Any priority</option>
            {taskPriorities.map((priority) => <option key={priority} value={priority}>{priority}</option>)}
          </select>
        </label>
        <label>
          Due date
          <select
            aria-label="Filter by due date"
            value={taskFilters.due}
            onChange={(event) => setTaskFilters({ ...taskFilters, due: event.target.value })}
          >
            <option value="">Any date</option>
            <option value="overdue">Overdue</option>
            <option value="today">Due today</option>
            <option value="next-week">Next 7 days</option>
            <option value="undated">No due date</option>
          </select>
        </label>
        {anyFilterApplied && <button type="button" className="secondary-button" onClick={clearFilters}>Clear filters</button>}
      </div>
      <TaskList
        {...taskListProps}
        tasks={visibleTasks}
        hasTasks={tasks.length > 0}
        emptyMessage={
          detailsFiltered
            ? "No tasks match these filters."
            : searchQuery.trim() ? "No tasks match your search." : undefined
        }
      />
    </section>
  );
}
