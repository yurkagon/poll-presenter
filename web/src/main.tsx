import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import './index.css';
import { RequireAuth } from './components/auth/RequireAuth';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { LandingPage } from './pages/LandingPage';
import { ParticipantPage } from './pages/ParticipantPage';
import { PresenterPage } from './pages/PresenterPage';
import { AdminPage } from './pages/admin/AdminPage';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/present" element={<PresenterPage />} />
        <Route path="/stage" element={<Navigate to="/present" replace />} />
        <Route path="/vote" element={<ParticipantPage />} />
        <Route path="/join" element={<Navigate to="/vote" replace />} />
        <Route path="/login" element={<AdminLoginPage />} />
        <Route path="/admin" element={<RequireAuth><AdminPage /></RequireAuth>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>,
);
