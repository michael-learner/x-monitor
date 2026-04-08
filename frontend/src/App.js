import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import "@/App.css";
import Layout from "@/components/Layout";
import Dashboard from "@/components/Dashboard";
import Keywords from "@/components/Keywords";
import Reports from "@/components/Reports";
import Settings from "@/components/Settings";

export const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="keywords" element={<Keywords />} />
          <Route path="reports" element={<Reports />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
