const filters = [
  { value: "all", label: "All tasks" },
  { value: "pending", label: "Pending" },
  { value: "completed", label: "Completed" },
];

export default function TaskFilters({ activeFilter, onChange }) {
  return (
    <div className="filters" role="group" aria-label="Filter tasks">
      {filters.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          className={`filter ${activeFilter === value ? "active" : ""}`}
          onClick={() => onChange(value)}
          aria-pressed={activeFilter === value}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
