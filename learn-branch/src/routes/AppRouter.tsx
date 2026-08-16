import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import WelcomePage from '../pages/WelcomePage';
import SessionsPage from '../pages/SessionsPage';
import SessionDetailPage from '../pages/SessionDetailPage';

/**
 * Main application router
 * Routes:
 * - / - Welcome page (shown when no vault configured)
 * - /sessions - Session list
 * - /session/:id - Session detail (conversation graph + node detail)
 */
export default function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<WelcomePage />} />
        <Route path="/sessions" element={<SessionsPage />} />
        <Route path="/session/:id" element={<SessionDetailPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
