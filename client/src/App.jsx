import { BrowserRouter, Route, Routes } from "react-router";
import WorkspacePage from "./pages/WorkspacePage.jsx";
import "./App.css";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<WorkspacePage />} />
      </Routes>
    </BrowserRouter>
  );
}
