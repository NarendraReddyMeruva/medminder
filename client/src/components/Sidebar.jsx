import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Home, Pill, Clock, Users, PackageOpen, BarChart3,
  QrCode, User, LogOut, X, Settings
} from 'lucide-react';

const Sidebar = ({ isOpen, onClose }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
    { name: 'Dashboard', path: '/', icon: <Home size={20} /> },
    { name: 'Medicines', path: '/medicines', icon: <Pill size={20} /> },
    { name: 'Reminders', path: '/reminders', icon: <Clock size={20} /> },
    { name: 'Family Share', path: '/family', icon: <Users size={20} /> },
    { name: 'Low Stock Refills', path: '/refills', icon: <PackageOpen size={20} /> },
    { name: 'Health Reports', path: '/reports', icon: <BarChart3 size={20} /> },
    { name: 'Scan QR Code', path: '/scan', icon: <QrCode size={20} /> },
    { name: 'Profile & Settings', path: '/profile', icon: <Settings size={20} /> },
  ];

  return (
    <>
      {/* Drawer Overlay for Mobile */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* Sidebar Container */}
      <aside className={`
        fixed bottom-0 top-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-300 lg:sticky lg:translate-x-0
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        {/* Mobile Header Close button */}
        <div className="flex h-16 items-center justify-between px-6 border-b border-slate-100 lg:hidden">
          <span className="font-extrabold text-indigo-600 text-lg">Menu Navigation</span>
          <button
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-50 hover:text-slate-700"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1.5 px-4 py-6 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.name}
              to={item.path}
              onClick={onClose}
              className={({ isActive }) => `
                flex items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-semibold transition-all duration-200
                ${isActive
                  ? 'bg-indigo-50 text-indigo-600 shadow-sm border-l-4 border-indigo-600'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                }
              `}
            >
              {item.icon}
              <span>{item.name}</span>
            </NavLink>
          ))}
        </nav>

        {/* Footer Logout section */}
        <div className="border-t border-slate-100 p-4">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-semibold text-red-500 hover:bg-red-50 hover:text-red-700 transition"
          >
            <LogOut size={20} />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
