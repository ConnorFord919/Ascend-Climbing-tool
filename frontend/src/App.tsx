import { Route, Routes } from "react-router";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import BetaMapPage from "./pages/BetaMapPage";
import HomePage from "./pages/HomePage";
import LogbookClimbPage from "./pages/LogbookClimbPage";
import LogbookPage from "./pages/LogbookPage";
import LoginPage from "./pages/LoginPage";
import NotFoundPage from "./pages/NotFoundPage";
import ProjectPage from "./pages/ProjectPage";
import ProjectsPage from "./pages/ProjectsPage";
import RegisterPage from "./pages/RegisterPage";
import SessionPage from "./pages/SessionPage";
import SessionsPage from "./pages/SessionsPage";
import SettingsPage from "./pages/SettingsPage";

function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:id" element={<ProjectPage />} />
          <Route path="logbook" element={<LogbookPage />} />
          <Route path="logbook/:id" element={<LogbookClimbPage />} />
          <Route path="sessions" element={<SessionsPage />} />
          <Route path="sessions/:id" element={<SessionPage />} />
          <Route path="settings/:section?" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route element={<Layout isFullScreen />}>
        <Route element={<ProtectedRoute />}>
          <Route path="climbs/:id/beta-map" element={<BetaMapPage />} />
        </Route>
      </Route>
    </Routes>
  );
}

export default App;
