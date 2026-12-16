import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LandingPage } from './pages/LandingPage';
import { WorkspacePage } from './pages/WorkspacePage';
import { ToolsPage } from './pages/ToolsPage';
import { SettingsPage } from './pages/SettingsPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/app" element={<WorkspacePage mode="home" />} />
        <Route path="/app/upload" element={<WorkspacePage mode="upload" />} />
        <Route path="/app/session/:sessionId" element={<WorkspacePage />} />
        <Route path="/app/tools" element={<ToolsPage />} />
        <Route path="/app/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
