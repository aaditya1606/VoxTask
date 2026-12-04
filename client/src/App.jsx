import { BrowserRouter, Route, Routes } from "react-router";
import AgendaView from "./pages/AgendaView.jsx";
import BoardView from "./pages/BoardView.jsx";
import TasksView from "./pages/TasksView.jsx";
import WorkspacePage from "./pages/WorkspacePage.jsx";
import "./App.css";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<WorkspacePage />}>
          <Route index element={<BoardView />} />
          <Route path="tasks" element={<TasksView />} />
          <Route path="agenda" element={<AgendaView />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
