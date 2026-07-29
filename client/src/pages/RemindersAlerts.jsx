import React, { useState, useEffect } from 'react';
import { apiRequest } from '../utils/api';
import { CheckCircle2, XCircle, AlertCircle, Clock, Calendar } from 'lucide-react';

const RemindersAlerts = () => {
  const [activeTab, setActiveTab] = useState('today');
  const [doses, setDoses] = useState([]);
  const [missed, setMissed] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      setError('');
      
      if (activeTab === 'today') {
        const todayData = await apiRequest('/doselogs/today');
        setDoses(todayData);
      } else if (activeTab === 'missed') {
        const missedData = await apiRequest('/doselogs/missed');
        setMissed(missedData);
      } else if (activeTab === 'history') {
        // Mock historical compile by fetching overall weekly data
        const overview = await apiRequest('/reports/overview?range=weekly');
        setHistory(overview.logs || []);
      }
    } catch (err) {
      setError(err.message || 'Failed to load reminder logs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeTab]);

  const handleTakeDose = async (id) => {
    try {
      await apiRequest(`/doselogs/${id}/take`, { method: 'PUT', body: { actionSource: 'app' } });
      await loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSkipDose = async (id) => {
    try {
      await apiRequest(`/doselogs/${id}/skip`, { method: 'PUT' });
      await loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  const tabs = [
    { id: 'today', name: 'Today\'s Timings' },
    { id: 'missed', name: 'Missed Alarms' },
    { id: 'history', name: 'Weekly Archives' }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Medication Reminders</h1>
        <p className="text-sm text-slate-500">Track and log intakes for active medical routines.</p>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 p-4 border border-red-200 text-sm font-semibold text-red-600">
          {error}
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-slate-200">
        <nav className="flex gap-6" aria-label="Tabs">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`pb-4 text-sm font-bold border-b-2 transition
                  ${isActive
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-slate-400 hover:border-slate-300 hover:text-slate-700'}
                `}
              >
                {tab.name}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex h-48 items-center justify-center">
          <div className="h-6 w-6 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600" />
        </div>
      ) : (
        <div className="space-y-4">
          
          {/* TODAY TAB */}
          {activeTab === 'today' && (
            doses.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500">
                No reminders scheduled for today.
              </div>
            ) : (
              doses.map((dose) => (
                <div key={dose._id} className="rounded-2xl border border-slate-200 bg-white p-4 flex items-center justify-between gap-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">💊</span>
                    <div>
                      <h3 className="font-extrabold text-slate-800 text-base">{dose.medicineId.name}</h3>
                      <p className="text-xs text-slate-400">
                        Scheduled: {new Date(dose.scheduledTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {dose.medicineId.dosage}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    {dose.status === 'pending' || dose.status === 'missed' ? (
                      <>
                        <button
                          onClick={() => handleTakeDose(dose._id)}
                          className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-bold transition"
                        >
                          <CheckCircle2 size={14} /> Log Taken
                        </button>
                        <button
                          onClick={() => handleSkipDose(dose._id)}
                          className="flex items-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 px-4 py-2 text-xs font-bold border border-slate-200 transition"
                        >
                          <XCircle size={14} /> Skip
                        </button>
                      </>
                    ) : (
                      <span className={`rounded-full px-3 py-1 text-xs font-bold border capitalize
                        ${dose.status === 'taken' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'}
                      `}>
                        {dose.status}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )
          )}

          {/* MISSED TAB */}
          {activeTab === 'missed' && (
            missed.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500">
                ⭐ Awesome! You have no missed doses.
              </div>
            ) : (
              missed.map((dose) => (
                <div key={dose._id} className="rounded-2xl border border-red-200 bg-red-50/50 p-4 flex items-center justify-between gap-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="rounded-full bg-red-100 p-2 text-red-600 shrink-0">
                      <AlertCircle size={20} />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-slate-800 text-base">{dose.medicineId.name}</h3>
                      <p className="text-xs text-red-600">
                        Overdue since: {new Date(dose.scheduledTime).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => handleTakeDose(dose._id)}
                    className="flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-bold transition shadow-md shadow-indigo-100"
                  >
                    Take Now
                  </button>
                </div>
              ))
            )
          )}

          {/* HISTORY TAB */}
          {activeTab === 'history' && (
            history.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500">
                No logs archived for the past week.
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-400 font-semibold text-xs uppercase">
                      <th className="p-4">Date & Time</th>
                      <th className="p-4">Medication</th>
                      <th className="p-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {history.map((log) => (
                      <tr key={log._id}>
                        <td className="p-4 text-slate-600 flex items-center gap-2">
                          <Clock size={14} className="text-slate-300" />
                          {new Date(log.scheduledTime).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                        </td>
                        <td className="p-4 text-slate-800">
                          {log.medicineId?.name || 'Deleted Medicine'}
                        </td>
                        <td className="p-4">
                          <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase border
                            ${log.status === 'taken' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' :
                              log.status === 'missed' ? 'bg-red-50 text-red-600 border-red-200' :
                              log.status === 'skipped' ? 'bg-slate-100 text-slate-500 border-slate-200' : 'bg-amber-50 text-amber-600 border-amber-200'}
                          `}>
                            {log.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
};

export default RemindersAlerts;
