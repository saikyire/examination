import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { StudentAccessPage } from './pages/student/StudentAccessPage';
import { PublicExamAccessPage } from './pages/student/PublicExamAccessPage';
import { InstructionsPage } from './pages/student/InstructionsPage';
import { ExamPortalPage } from './pages/student/ExamPortalPage';
import { StudentResultPage } from './pages/student/StudentResultPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminLayout } from './layouts/AdminLayout';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminExamsPage } from './pages/admin/AdminExamsPage';
import { AdminCreateExamPage } from './pages/admin/AdminCreateExamPage';
import { AdminStudentsPage } from './pages/admin/AdminStudentsPage';
import { AdminAttemptsPage } from './pages/admin/AdminAttemptsPage';
import { AdminResultsPage } from './pages/admin/AdminResultsPage';
import { AdminSyncPage } from './pages/admin/AdminSyncPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<StudentAccessPage />} />
        <Route path="/exam/:publicExamId" element={<PublicExamAccessPage />} />
        <Route path="/student/instructions/:examId" element={<InstructionsPage />} />
        <Route path="/student/exam/:attemptId" element={<ExamPortalPage />} />
        <Route path="/student/result/:attemptId" element={<StudentResultPage />} />

        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboardPage />} />
          <Route path="exams" element={<AdminExamsPage />} />
          <Route path="exams/create" element={<AdminCreateExamPage />} />
          <Route path="students" element={<AdminStudentsPage />} />
          <Route path="attempts" element={<AdminAttemptsPage />} />
          <Route path="results" element={<AdminResultsPage />} />
          <Route path="sync" element={<AdminSyncPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
