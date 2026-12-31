import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useState } from "react";
import MainLayout from "./layouts/MainLayout";
import Logs from "./pages/Logs";
import WarningDeviceLogs from "./pages/WarningDeviceLogs";
import ActivityLogs from "./pages/ActivityLogs";
import Analytics from "./pages/Analytics";
import SensorHistory from "./pages/SensorHistory";
import ScaleRealtime from "./pages/ScaleRealtime";
import ScheduleHistory from "./pages/ScheduleHistory";
import ShrimpTrayAiImages from "./pages/ShrimpTrayAiImages";
import Login from "./pages/Login";

function App() {
  // Real Auth State based on JWT
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(!!localStorage.getItem('mebieco_jwt'));

  return (
    <BrowserRouter>
      <Routes>
        <Route 
          path="/login" 
          element={
            isAuthenticated ? 
            <Navigate to="/logs" replace /> : 
            <Login onLogin={() => setIsAuthenticated(true)} />
          } 
        />
        
        <Route 
          path="/" 
          element={
            isAuthenticated ? 
            <MainLayout onLogout={() => {
              localStorage.removeItem('mebieco_jwt');
              setIsAuthenticated(false);
            }} /> : 
            <Navigate to="/login" replace />
          }
        >
          {/* Index Route auto redirects to Logs */}
          <Route index element={<Navigate to="/logs" replace />} />
          
          <Route path="logs" element={<Logs />} />
          <Route path="warning-device-logs" element={<WarningDeviceLogs />} />
          <Route path="activity-logs" element={<ActivityLogs />} />
          <Route path="schedule-history" element={<ScheduleHistory />} />
          <Route path="sensor-history" element={<SensorHistory />} />
          <Route path="scale-realtime" element={<ScaleRealtime />} />
          <Route path="shrimp-tray-ai" element={<ShrimpTrayAiImages />} />
          <Route path="analytics" element={<Analytics />} />
        </Route>
        
        {/* Catch-all route */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
