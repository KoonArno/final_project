// File: web/src/App.js
// ❗️❗️ [แก้ไข] - เอา <BrowserRouter> ที่ซ้อนกันออก ❗️❗️

import React from 'react';
// ⭐️ 1. เอา BrowserRouter ออกจาก import นี้
import { Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import theme from './theme';
import { getToken } from './auth';

// Page Imports
import AdminLayout from './AdminLayout';
import LoginPage from './LoginPage';
import DashboardHome from './DashboardHome';
import UserManagement from './UserManagement';
import GeofenceManagement from './GeofenceManagement';
import SubjectManagement from './SubjectManagement';
import SubjectEnrollmentPage from './SubjectEnrollmentPage';
import AttendanceLogPage from './AttendanceLogPage';

// PrivateRoute Component
const PrivateRoute = ({ children }) => {
  const token = getToken();
  if (!token) {
    // Redirect to login if no token
    return <Navigate to="/login" replace />;
  }
  return children;
};

function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      
      {/* ⭐️ 2. ไม่ต้องมี <BrowserRouter> ที่นี่ */}
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        
        <Route 
          path="/" 
          element={
            <PrivateRoute>
              <AdminLayout /> 
            </PrivateRoute>
          }
        >
          {/* (โครงสร้าง Route ที่ทำไว้ถูกต้องแล้ว) */}
          <Route index element={<DashboardHome />} /> 
          <Route path="users" element={<UserManagement />} />
          <Route path="geofences" element={<GeofenceManagement />} />
          
          <Route path="subjects">
            <Route index element={<SubjectManagement />} /> 
            <Route path=":id" element={<SubjectEnrollmentPage />} />
          </Route>

          <Route path="logs" element={<AttendanceLogPage />} />
          
          <Route path="*" element={<Navigate to="/" replace />} /> 
        </Route>
        
        <Route path="*" element={<Navigate to="/" replace />} /> 
      </Routes>
      {/* ⭐️ 3. ไม่ต้องมี </BrowserRouter> ที่นี่ */}

    </ThemeProvider>
  );
}

export default App;