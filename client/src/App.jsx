import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import AgendaView from "./pages/AgendaView.jsx";
import AnalyticsView from "./pages/AnalyticsView.jsx";
import BoardView from "./pages/BoardView.jsx";
import TasksView from "./pages/TasksView.jsx";
import WorkspacePage from "./pages/WorkspacePage.jsx";
import "./App.css";

const AccountWorkspace = lazy(() => import("./features/cloud/AccountWorkspace.jsx"));
const cloudEnabled = import.meta.env.VITE_SUPABASE_URL &&
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.startsWith("sb_publishable_");

export default function App() {
  const workspace = cloudEnabled ? (
    <Suspense fallback={<main className="account-loading"><p role="status">Opening VoxTask…</p></main>}>
      <AccountWorkspace />
    </Suspense>
  ) : <WorkspacePage />;

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={workspace}>
          <Route index element={<BoardView />} />
          <Route path="tasks" element={<TasksView />} />
          <Route path="agenda" element={<AgendaView />} />
          <Route path="analytics" element={<AnalyticsView />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
