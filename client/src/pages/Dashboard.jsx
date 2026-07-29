import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../utils/api';
import { Link } from 'react-router-dom';
import {
  CheckCircle2, XCircle, AlertTriangle, Play, RefreshCw,
  Plus, QrCode, FileText, HeartPulse, User, Calendar
} from 'lucide-react';

const Dashboard = () => {
  const { user } = useAuth();
  
  // States
  const [doses, setDoses] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [caregiverData, setCaregiverData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadPatientDashboard = async () => {
    try {
      setError('');
      const dosesData = await apiRequest('/doselogs/today');
      setDoses(dosesData);

      const metricsData = await apiRequest('/reports/overview?range=weekly');
      setMetrics(metricsData);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard data');
    }
  };

  const loadCaregiverDashboard = async () => {
    try {
      setError('');
      const data = await apiRequest('/auth/caregiver/dashboard');
      setCaregiverData(data);
    } catch (err) {
      setError(err.message || 'Failed to load caregiver patient records');
    }
  };

  useEffect(() => {
    if (user) {
      setLoading(true);
      if (user.role === 'caregiver') {
        loadCaregiverDashboard().finally(() => setLoading(false));
      } else {
        loadPatientDashboard().finally(() => setLoading(false));
      }
    }
  }, [user]);

  const handleTakeDose = async (id) => {
    try {
      await apiRequest(`/doselogs/${id}/take`, { method: 'PUT', body: { actionSource: 'app' } });
      await loadPatientDashboard();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSkipDose = async (id) => {
    try {
      await apiRequest(`/doselogs/${id}/skip`, { method: 'PUT' });
      await loadPatientDashboard();
    } catch (err) {
      alert(err.message);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600" />
      </div>
    );
  }

  // CAREGIVER DASHBOARD VIEW
  if (user.role === 'caregiver') {
    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="rounded-2xl bg-indigo-900 p-6 text-white shadow-xl">
          <p className="text-xs font-bold uppercase tracking-wider text-indigo-200">Welcome Back</p>
          <h1 className="text-3xl font-extrabold tracking-tight mt-1">Caregiver Panel: {user.name}</h1>
          <p className="mt-2 text-sm text-indigo-100">Review schedule completion logs and stats for your linked patients.</p>
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 p-4 border border-red-200 text-sm font-semibold text-red-600">
            {error}
          </div>
        )}

        {caregiverData.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-12 text-center">
            <span className="text-4xl">👥</span>
            <h3 className="mt-4 text-lg font-bold text-slate-800">No Patients Linked Yet</h3>
            <p className="mt-2 text-sm text-slate-500">Ask family members to add your email address in their "Family Share" tab.</p>
            <Link to="/family" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg hover:bg-indigo-700 transition">
              <Plus size={18} /> Manage Links
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {caregiverData.map((item) => (
              <div key={item.patient._id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between">
                <div className="space-y-4">
                  {/* Patient Header */}
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-50 font-bold text-indigo-600 uppercase">
                        {item.patient.name.charAt(0)}
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900">{item.patient.name}</h3>
                        <p className="text-xs text-slate-400">{item.patient.email}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold text-slate-400 uppercase block">Weekly Adherence</span>
                      <span className="text-2xl font-black text-indigo-600">{item.todayAdherence}%</span>
                    </div>
                  </div>

                  {/* Patient Doses */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">Today's Schedule</h4>
                    {item.todayDoses.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No doses scheduled for today.</p>
                    ) : (
                      <div className="space-y-2">
                        {item.todayDoses.map((dose) => (
                          <div key={dose._id} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5 border border-slate-100">
                            <div>
                              <p className="text-xs font-bold text-slate-800">{dose.medicineId.name}</p>
                              <span className="text-[10px] text-slate-400">
                                {new Date(dose.scheduledTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {dose.medicineId.dosage}
                              </span>
                            </div>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase
                              ${dose.status === 'taken' ? 'bg-emerald-50 text-emerald-600 border border-emerald-200' :
                                dose.status === 'missed' ? 'bg-red-50 text-red-600 border border-red-200' :
                                dose.status === 'skipped' ? 'bg-slate-100 text-slate-500 border border-slate-200' : 'bg-amber-50 text-amber-600 border border-amber-200'}
                            `}>
                              {dose.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex justify-end">
                  <Link
                    to={`/reports?userId=${item.patient._id}`}
                    className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1"
                  >
                    <FileText size={14} /> Full Adherence Report
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // PATIENT DASHBOARD VIEW
  const missedDoses = doses.filter(d => d.status === 'missed');
  const lowStockThresholdMeds = metrics?.lowStockMedicines || [];

  return (
    <div className="space-y-6">
      {/* Header card */}
      <div className="rounded-2xl bg-indigo-900 p-6 text-white shadow-xl flex flex-col justify-between md:flex-row md:items-center gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-indigo-200">
            {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight mt-1">Hello, {user.name}!</h1>
          <p className="mt-2 text-sm text-indigo-100">Keep up the good work. Don't forget to take your doses today.</p>
        </div>
        
        {/* Adherence Circle */}
        {metrics && (
          <div className="flex items-center gap-4 bg-indigo-950/40 rounded-2xl p-4 border border-indigo-700/30">
            <div className="text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-300 block">Compliance</span>
              <span className="text-3xl font-black text-white">{metrics.adherenceRate}%</span>
            </div>
            <div className="h-12 w-12 rounded-full border-4 border-indigo-700/50 flex items-center justify-center text-xs font-bold" style={{
              borderColor: metrics.adherenceRate >= 85 ? '#10b981' : (metrics.adherenceRate >= 60 ? '#f59e0b' : '#ef4444')
            }}>
              ⭐
            </div>
          </div>
        )}
      </div>

      {/* Alerts */}
      {missedDoses.length > 0 && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-red-100 p-2 text-red-600 shrink-0">
              <AlertTriangle size={20} />
            </div>
            <div>
              <p className="text-sm font-bold">You have {missedDoses.length} missed doses!</p>
              <p className="text-xs text-red-600">Please take them as soon as possible or contact your caregiver.</p>
            </div>
          </div>
          <Link to="/reminders" className="rounded-xl bg-red-600 hover:bg-red-700 text-white px-4 py-2 text-xs font-bold text-center transition">
            Review Missed Doses
          </Link>
        </div>
      )}

      {/* Grid columns */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Today's schedule timeline */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Calendar size={18} className="text-indigo-600" /> Today's Schedule
            </h2>
            <button
              onClick={loadPatientDashboard}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 transition"
              title="Refresh"
            >
              <RefreshCw size={16} />
            </button>
          </div>

          {doses.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
              <span className="text-3xl">📭</span>
              <h3 className="mt-3 text-sm font-semibold text-slate-800">No scheduled doses for today</h3>
              <p className="mt-1 text-xs text-slate-400">Add medicines and configure schedules to see reminders here.</p>
              <Link to="/medicines/add" className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-md hover:bg-indigo-700 transition">
                <Plus size={14} /> Add Medicine
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {doses.map((dose) => (
                <div
                  key={dose._id}
                  className={`rounded-2xl border p-4 bg-white transition duration-200 flex items-center justify-between gap-4
                    ${dose.status === 'taken' ? 'border-slate-200 opacity-70' : 'border-indigo-100 shadow-sm'}
                  `}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">
                      {dose.medicineId.form === 'tablet' ? '💊' :
                       dose.medicineId.form === 'capsule' ? '💊' :
                       dose.medicineId.form === 'syrup' ? '🧪' :
                       dose.medicineId.form === 'injection' ? '💉' : '💧'}
                    </span>
                    <div>
                      <h4 className="font-bold text-slate-800">{dose.medicineId.name}</h4>
                      <p className="text-xs text-slate-400">
                        {new Date(dose.scheduledTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {dose.medicineId.dosage}
                      </p>
                      {dose.medicineId.instructions && (
                        <span className="inline-block mt-1 bg-slate-100 text-slate-600 rounded px-1.5 py-0.5 text-[10px]">
                          {dose.medicineId.instructions}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-1.5">
                    {dose.status === 'pending' || dose.status === 'missed' ? (
                      <>
                        <button
                          onClick={() => handleTakeDose(dose._id)}
                          className="flex items-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-bold transition"
                        >
                          <CheckCircle2 size={14} /> Taken
                        </button>
                        <button
                          onClick={() => handleSkipDose(dose._id)}
                          className="flex items-center gap-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 px-3 py-1.5 text-xs font-bold transition border border-slate-200"
                        >
                          <XCircle size={14} /> Skip
                        </button>
                      </>
                    ) : (
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold capitalize border
                        ${dose.status === 'taken' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'}
                      `}>
                        {dose.status}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quick panels */}
        <div className="space-y-6">
          {/* Quick links card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-slate-800 text-sm">Quick Actions</h3>
            <div className="grid grid-cols-3 gap-3">
              <Link to="/scan" className="flex flex-col items-center justify-center p-3 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 hover:bg-indigo-100 transition text-center">
                <QrCode size={20} className="mb-1.5" />
                <span className="text-[10px] font-bold">Scan QR</span>
              </Link>
              <Link to="/medicines/add" className="flex flex-col items-center justify-center p-3 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 hover:bg-emerald-100 transition text-center">
                <Plus size={20} className="mb-1.5" />
                <span className="text-[10px] font-bold">Add Pill</span>
              </Link>
              <Link to="/reports" className="flex flex-col items-center justify-center p-3 rounded-xl bg-slate-50 border border-slate-100 text-slate-600 hover:bg-slate-100 transition text-center">
                <FileText size={20} className="mb-1.5" />
                <span className="text-[10px] font-bold">Report</span>
              </Link>
            </div>
          </div>

          {/* Adherence Breakdown Card */}
          {metrics && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                <HeartPulse size={16} className="text-emerald-600" /> Compliance Log
              </h3>
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold text-slate-600">
                  <span>Doses Scheduled</span>
                  <span>{metrics.totalDoses}</span>
                </div>
                <div className="flex justify-between text-xs font-semibold text-emerald-600">
                  <span>Doses Taken</span>
                  <span>{metrics.takenCount}</span>
                </div>
                <div className="flex justify-between text-xs font-semibold text-red-500">
                  <span>Doses Missed</span>
                  <span>{metrics.missedCount}</span>
                </div>
                <div className="flex justify-between text-xs font-semibold text-slate-400">
                  <span>Doses Skipped</span>
                  <span>{metrics.skippedCount}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
