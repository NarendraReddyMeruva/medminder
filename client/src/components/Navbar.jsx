import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Bell, Menu, User, LogOut, Check, X, ShieldAlert, AlertTriangle } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

const Navbar = ({ onToggleSidebar }) => {
  const { user, logout, notifications, clearNotification } = useAuth();
  const [showNotifications, setShowNotifications] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'reminder':
        return <div className="rounded-full bg-indigo-100 p-1.5 text-indigo-600">💊</div>;
      case 'family':
        return <div className="rounded-full bg-red-100 p-1.5 text-red-600"><ShieldAlert size={16} /></div>;
      case 'refill':
        return <div className="rounded-full bg-amber-100 p-1.5 text-amber-600"><AlertTriangle size={16} /></div>;
      default:
        return <div className="rounded-full bg-slate-100 p-1.5 text-slate-600"><Bell size={16} /></div>;
    }
  };

  return (
    <nav className="sticky top-0 z-40 flex h-16 w-full items-center justify-between border-b border-slate-200 bg-white px-4 shadow-sm lg:px-6">
      {/* Menu Toggle & Logo */}
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleSidebar}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 lg:hidden focus:outline-none"
        >
          <Menu size={20} />
        </button>
        <Link to="/" className="flex items-center gap-2">
          <span className="text-2xl">💊</span>
          <span className="text-xl font-extrabold tracking-tight text-indigo-600 sm:block">MedMinder</span>
        </Link>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-4">
        {/* Notification Bell Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus:outline-none"
          >
            <Bell size={20} />
            {notifications.length > 0 && (
              <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white ring-2 ring-white">
                {notifications.length}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white py-2 shadow-lg ring-1 ring-black/5 z-50">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 pb-2">
                <span className="font-bold text-slate-800 text-sm">Notifications</span>
                {notifications.length > 0 && (
                  <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-xs font-semibold text-indigo-600">
                    {notifications.length} New
                  </span>
                )}
              </div>

              <div className="max-h-64 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    No new alerts or reminders.
                  </div>
                ) : (
                  notifications.map((notif) => (
                    <div key={notif.id} className="flex gap-3 px-4 py-3 hover:bg-slate-50 border-b border-slate-50 last:border-0 relative group">
                      <div className="mt-0.5 shrink-0">
                        {getNotificationIcon(notif.type)}
                      </div>
                      <div className="flex-1 space-y-0.5 pr-4">
                        <p className="text-xs text-slate-800 font-medium leading-relaxed">{notif.message}</p>
                        <span className="text-[10px] text-slate-400">
                          {new Date(notif.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <button
                        onClick={() => clearNotification(notif.id)}
                        className="absolute right-2 top-2 p-1 text-slate-300 hover:text-slate-600 rounded focus:outline-none"
                        title="Dismiss"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Card */}
        {user && (
          <div className="flex items-center gap-2 border-l border-slate-200 pl-4">
            <div className="hidden text-right lg:block">
              <p className="text-xs font-semibold text-slate-800">{user.name}</p>
              <p className="text-[10px] font-medium text-slate-400 capitalize">{user.role}</p>
            </div>
            <Link
              to="/profile"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 border border-indigo-200 font-bold uppercase hover:bg-indigo-100 transition"
            >
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.name} className="h-full w-full rounded-full object-cover" />
              ) : (
                user.name.charAt(0)
              )}
            </Link>
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
