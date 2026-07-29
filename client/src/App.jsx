import React, { useState } from 'react';
import { Routes, Route, Outlet } from 'react-router-dom';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import PrivateRoute from './components/PrivateRoute';
import { AuthProvider } from './context/AuthContext';

// Pages
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import MedicinesList from './pages/MedicinesList';
import AddEditMedicine from './pages/AddEditMedicine';
import MedicineDetails from './pages/MedicineDetails';
import RemindersAlerts from './pages/RemindersAlerts';
import FamilyNotifications from './pages/FamilyNotifications';
import RefillReminders from './pages/RefillReminders';
import HealthReports from './pages/HealthReports';
import QrScan from './pages/QrScan';
import ProfileSettings from './pages/ProfileSettings';

// Layout wrapping sidebar and nav
const MainLayout = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-slate-50">
      <Navbar onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)} />
      <div className="flex flex-1 overflow-hidden relative">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Public auth paths */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Protected Dashboard core */}
        <Route path="/" element={<PrivateRoute><MainLayout /></PrivateRoute>}>
          <Route index element={<Dashboard />} />
          <Route path="medicines" element={<MedicinesList />} />
          <Route path="medicines/add" element={<AddEditMedicine />} />
          <Route path="medicines/edit/:id" element={<AddEditMedicine />} />
          <Route path="medicines/:id" element={<MedicineDetails />} />
          <Route path="reminders" element={<RemindersAlerts />} />
          <Route path="family" element={<FamilyNotifications />} />
          <Route path="refills" element={<RefillReminders />} />
          <Route path="reports" element={<HealthReports />} />
          <Route path="scan" element={<QrScan />} />
          <Route path="profile" element={<ProfileSettings />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}

export default App;
