import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { User, Phone, Globe, Bell, Mail, ShieldAlert, Save } from 'lucide-react';

const ProfileSettings = () => {
  const { user, updateProfile } = useAuth();

  // Form states
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [timezone, setTimezone] = useState('UTC');
  
  // Notification states
  const [pushNotif, setPushNotif] = useState(true);
  const [smsNotif, setSmsNotif] = useState(false);
  const [emailNotif, setEmailNotif] = useState(true);

  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Hydrate form values on mount or when user changes
  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
      setTimezone(user.timezone || 'UTC');
      
      if (user.notificationPreferences) {
        setPushNotif(!!user.notificationPreferences.push);
        setSmsNotif(!!user.notificationPreferences.sms);
        setEmailNotif(!!user.notificationPreferences.email);
      }
    }
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setSuccessMsg('');
    setErrorMsg('');

    try {
      await updateProfile({
        name,
        phone,
        timezone,
        notificationPreferences: {
          push: pushNotif,
          sms: smsNotif,
          email: emailNotif
        }
      });
      setSuccessMsg('Profile updated successfully!');
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update profile settings');
    } finally {
      setLoading(false);
    }
  };

  const timezoneOptions = [
    { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
    { value: 'Asia/Kolkata', label: 'IST (Indian Standard Time - GMT+5:30)' },
    { value: 'America/New_York', label: 'EST (Eastern Standard Time - GMT-5:00)' },
    { value: 'America/Chicago', label: 'CST (Central Standard Time - GMT-6:00)' },
    { value: 'America/Denver', label: 'MST (Mountain Standard Time - GMT-7:00)' },
    { value: 'America/Los_Angeles', label: 'PST (Pacific Standard Time - GMT-8:00)' },
    { value: 'Europe/London', label: 'BST / GMT (London - GMT+0:00 / +1:00)' },
    { value: 'Europe/Paris', label: 'CEST (Paris - GMT+1:00 / +2:00)' },
    { value: 'Asia/Tokyo', label: 'JST (Tokyo - GMT+9:00)' }
  ];

  if (!user) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header card */}
      <div className="rounded-2xl bg-indigo-900 p-6 text-white shadow-xl">
        <p className="text-xs font-bold uppercase tracking-wider text-indigo-200">Settings</p>
        <h1 className="text-3xl font-extrabold tracking-tight mt-1">Profile & Settings</h1>
        <p className="mt-2 text-sm text-indigo-100">
          Manage your personal identifiers, alert mechanisms, and communication channels.
        </p>
      </div>

      {successMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-700">
          {successMsg}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-600">
          {errorMsg}
        </div>
      )}

      {/* Main Settings Card */}
      <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden divide-y divide-slate-100">
        
        {/* Section 1: Account Overview */}
        <div className="p-6 space-y-4">
          <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
            <ShieldAlert size={16} className="text-indigo-600" /> Account Information
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Registered Email</span>
              <span className="text-sm font-bold text-slate-700 block mt-0.5">{user.email}</span>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Profile Role</span>
              <span className="text-sm font-bold text-indigo-600 uppercase tracking-wider block mt-0.5">{user.role}</span>
            </div>
          </div>
        </div>

        {/* Section 2: Core details */}
        <div className="p-6 space-y-4">
          <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
            <User size={16} className="text-indigo-600" /> Personal Profile
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500 uppercase">Full Name</label>
              <div className="relative rounded-xl border border-slate-200 focus-within:border-indigo-500 transition duration-150 bg-white">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400 pointer-events-none">
                  <User size={16} />
                </span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none bg-transparent"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500 uppercase">Phone Number</label>
              <div className="relative rounded-xl border border-slate-200 focus-within:border-indigo-500 transition duration-150 bg-white">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400 pointer-events-none">
                  <Phone size={16} />
                </span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. +1234567890"
                  className="w-full rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none bg-transparent"
                />
              </div>
            </div>

            <div className="col-span-1 md:col-span-2 space-y-1">
              <label className="text-xs font-bold text-slate-500 uppercase">Timezone Preference</label>
              <div className="relative rounded-xl border border-slate-200 focus-within:border-indigo-500 transition duration-150 bg-white">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400 pointer-events-none">
                  <Globe size={16} />
                </span>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none bg-transparent appearance-none cursor-pointer"
                >
                  {timezoneOptions.map(tz => (
                    <option key={tz.value} value={tz.value}>{tz.label}</option>
                  ))}
                </select>
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                Reminders will fire according to this selected timezone value.
              </p>
            </div>
          </div>
        </div>

        {/* Section 3: Notification Toggles */}
        <div className="p-6 space-y-4">
          <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
            <Bell size={16} className="text-indigo-600" /> Notifications Channels
          </h3>
          <div className="space-y-4">
            
            {/* Push notifications */}
            <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-100 bg-slate-50/50 hover:bg-slate-50 transition">
              <div className="flex items-start gap-3">
                <Bell className="text-indigo-500 shrink-0 mt-0.5" size={18} />
                <div>
                  <h4 className="text-xs font-bold text-slate-700">Push Alerts</h4>
                  <p className="text-[10px] text-slate-400 mt-0.5">Receive immediate pill alerts inside the web browser.</p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={pushNotif}
                onChange={(e) => setPushNotif(e.target.checked)}
                className="h-5 w-5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
              />
            </div>

            {/* Email alerts */}
            <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-100 bg-slate-50/50 hover:bg-slate-50 transition">
              <div className="flex items-start gap-3">
                <Mail className="text-indigo-500 shrink-0 mt-0.5" size={18} />
                <div>
                  <h4 className="text-xs font-bold text-slate-700">Email Alerts</h4>
                  <p className="text-[10px] text-slate-400 mt-0.5">Receive weekly reports and refill notifications via email.</p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={emailNotif}
                onChange={(e) => setEmailNotif(e.target.checked)}
                className="h-5 w-5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
              />
            </div>

            {/* SMS alerts */}
            <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-100 bg-slate-50/50 hover:bg-slate-50 transition">
              <div className="flex items-start gap-3">
                <Phone className="text-indigo-500 shrink-0 mt-0.5" size={18} />
                <div>
                  <h4 className="text-xs font-bold text-slate-700">SMS / Twilio Alerts</h4>
                  <p className="text-[10px] text-slate-400 mt-0.5">Receive urgent caregiver alert updates on mobile phone.</p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={smsNotif}
                onChange={(e) => setSmsNotif(e.target.checked)}
                className="h-5 w-5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
              />
            </div>

          </div>
        </div>

        {/* Form action */}
        <div className="p-6 bg-slate-50/50 flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 text-sm font-bold shadow-md hover:shadow-lg transition duration-150 disabled:opacity-50"
          >
            {loading ? (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
            ) : (
              <Save size={16} />
            )}
            Save Changes
          </button>
        </div>

      </form>
    </div>
  );
};

export default ProfileSettings;
