import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useState } from "react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import MainLayout from "./layouts/MainLayout";
import Logs from "./pages/Logs";
import Analytics from "./pages/Analytics";
import Login from "./pages/Login";

function App() {
  // Real Auth State based on JWT
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(!!localStorage.getItem('mebieco_jwt'));

  return (
    <>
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
            <Route path="analytics" element={<Analytics />} />
          </Route>
          
          {/* Catch-all route */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <SpeedInsights />
    </>
  );
}

export default App;
