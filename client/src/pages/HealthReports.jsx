import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiRequest } from '../utils/api';
import {
  FileText, Download, Calendar, Activity, CheckCircle,
  XCircle, AlertCircle, TrendingUp, RefreshCw
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, PieChart, Pie, Cell
} from 'recharts';

const HealthReports = () => {
  const [searchParams] = useSearchParams();
  const userId = searchParams.get('userId');

  const [range, setRange] = useState('weekly');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [pdfLoading, setPdfLoading] = useState(false);

  const fetchReportData = async () => {
    try {
      setLoading(true);
      setError('');
      const params = new URLSearchParams();
      params.append('range', range);
      if (userId) params.append('userId', userId);
      if (range === 'custom') {
        if (!startDate || !endDate) {
          setError('Please select both start and end dates.');
          setLoading(false);
          return;
        }
        params.append('startDate', startDate);
        params.append('endDate', endDate);
      }

      const report = await apiRequest(`/reports/overview?${params.toString()}`);
      setData(report);
    } catch (err) {
      setError(err.message || 'Failed to load health report analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportData();
  }, [range, userId]);

  const handleCustomSearch = (e) => {
    e.preventDefault();
    fetchReportData();
  };

  const downloadPdfReport = async () => {
    try {
      setPdfLoading(true);
      const token = localStorage.getItem('token');
      const params = new URLSearchParams();
      params.append('range', range);
      if (userId) params.append('userId', userId);
      if (range === 'custom') {
        params.append('startDate', startDate);
        params.append('endDate', endDate);
      }

      const response = await fetch(`/api/reports/pdf?${params.toString()}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to generate and download PDF');
      }

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.setAttribute('download', `HealthReport_${new Date().toISOString().split('T')[0]}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
    } catch (err) {
      alert(err.message || 'Error exporting PDF report');
    } finally {
      setPdfLoading(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600" />
      </div>
    );
  }

  // Prepping chart data
  const barChartData = [
    {
      name: 'Logs Status',
      Taken: data?.takenCount || 0,
      Missed: data?.missedCount || 0,
      Skipped: data?.skippedCount || 0,
    }
  ];

  const pieChartData = [
    { name: 'Taken', value: data?.takenCount || 0, color: '#10B981' },
    { name: 'Missed', value: data?.missedCount || 0, color: '#EF4444' },
    { name: 'Skipped', value: data?.skippedCount || 0, color: '#64748B' }
  ].filter(item => item.value > 0);

  const complianceColor = data?.adherenceRate >= 85
    ? 'text-emerald-600'
    : (data?.adherenceRate >= 60 ? 'text-amber-500' : 'text-red-500');

  const complianceBg = data?.adherenceRate >= 85
    ? 'bg-emerald-50 border-emerald-200'
    : (data?.adherenceRate >= 60 ? 'bg-amber-50 border-amber-200' : 'bg-red-50 border-red-200');

  return (
    <div className="space-y-6">
      {/* Header Panel */}
      <div className="rounded-2xl bg-indigo-900 p-6 text-white shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-indigo-200">
            Analytics & Adherence
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight mt-1">
            {userId ? 'Patient Health Report' : 'My Health Reports'}
          </h1>
          <p className="mt-1.5 text-sm text-indigo-100">
            Analyze medication compliance logs and export official PDF documents.
          </p>
        </div>
        <button
          onClick={downloadPdfReport}
          disabled={pdfLoading || !data || data.totalDoses === 0}
          className="flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white px-5 py-3 text-sm font-bold shadow-lg transition disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
        >
          {pdfLoading ? (
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
          ) : (
            <Download size={16} />
          )}
          Export PDF Report
        </button>
      </div>

      {/* Date Range Selection Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Calendar size={18} className="text-indigo-600" />
            <h3 className="font-bold text-slate-800 text-sm">Select Report Period</h3>
          </div>
          <div className="flex rounded-xl bg-slate-100 p-1">
            <button
              onClick={() => setRange('weekly')}
              className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${range === 'weekly' ? 'bg-white text-indigo-600 shadow' : 'text-slate-500 hover:text-slate-700'}`}
            >
              Weekly
            </button>
            <button
              onClick={() => setRange('monthly')}
              className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${range === 'monthly' ? 'bg-white text-indigo-600 shadow' : 'text-slate-500 hover:text-slate-700'}`}
            >
              Monthly
            </button>
            <button
              onClick={() => setRange('custom')}
              className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${range === 'custom' ? 'bg-white text-indigo-600 shadow' : 'text-slate-500 hover:text-slate-700'}`}
            >
              Custom Range
            </button>
          </div>
        </div>

        {range === 'custom' && (
          <form onSubmit={handleCustomSearch} className="flex flex-col sm:flex-row items-end gap-4 border-t border-slate-100 pt-4">
            <div className="w-full sm:w-auto">
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Start Date</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="w-full sm:w-auto">
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">End Date</label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full sm:w-auto flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 text-sm font-bold transition"
            >
              Apply Filter
            </button>
          </form>
        )}
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-600">
          {error}
        </div>
      )}

      {/* Main Analysis Block */}
      {data && (
        <>
          {/* Key Metric Overview Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className={`rounded-2xl border p-5 shadow-sm flex items-center justify-between ${complianceBg}`}>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Adherence Rate</p>
                <h3 className={`text-3xl font-black mt-1 ${complianceColor}`}>{data.adherenceRate}%</h3>
              </div>
              <Activity className={complianceColor} size={28} />
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Scheduled</p>
                <h3 className="text-3xl font-black mt-1 text-slate-800">{data.totalDoses}</h3>
              </div>
              <TrendingUp className="text-indigo-500" size={28} />
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Taken Doses</p>
                <h3 className="text-3xl font-black mt-1 text-emerald-600">{data.takenCount}</h3>
              </div>
              <CheckCircle className="text-emerald-500" size={28} />
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Missed Doses</p>
                <h3 className="text-3xl font-black mt-1 text-red-500">{data.missedCount}</h3>
              </div>
              <XCircle className="text-red-500" size={28} />
            </div>
          </div>

          {data.totalDoses === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
              <span className="text-4xl">📊</span>
              <h3 className="mt-4 text-base font-bold text-slate-800">No Logs Recorded for this Range</h3>
              <p className="mt-1 text-sm text-slate-500">Adherence statistics require logs of doses scheduled within the specified dates.</p>
            </div>
          ) : (
            <>
              {/* Visualizations Section */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Bar Adherence Chart */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                  <h3 className="font-bold text-slate-800 text-sm">Adherence Breakdown</h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={barChartData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="name" />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="Taken" fill="#10B981" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Missed" fill="#EF4444" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Skipped" fill="#64748B" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Pie Distribution Chart */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 flex flex-col justify-between">
                  <h3 className="font-bold text-slate-800 text-sm">Status Distribution</h3>
                  {pieChartData.length > 0 ? (
                    <div className="h-60 w-full flex items-center justify-center">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={pieChartData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                          >
                            {pieChartData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(value) => `${value} doses`} />
                          <Legend verticalAlign="bottom" height={36} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400 italic text-center py-12">No data distribution available.</p>
                  )}
                </div>
              </div>

              {/* Medicine-wise compliance list */}
              <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                <div className="p-5 border-b border-slate-100">
                  <h3 className="font-bold text-slate-800 text-sm">Medicine Breakdown</h3>
                  <p className="text-xs text-slate-400 mt-1">Specific compliance records mapped per medicine configuration.</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider border-b border-slate-100">
                        <th className="px-6 py-3.5">Medicine Name</th>
                        <th className="px-6 py-3.5">Dosage</th>
                        <th className="px-6 py-3.5">Intakes (Taken/Total)</th>
                        <th className="px-6 py-3.5 text-right">Adherence Rate</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {data.medicineWiseBreakdown.map((med) => {
                        const medColor = med.adherenceRate >= 85
                          ? 'text-emerald-600 bg-emerald-50 border-emerald-100'
                          : (med.adherenceRate >= 60 ? 'text-amber-600 bg-amber-50 border-amber-100' : 'text-red-600 bg-red-50 border-red-100');

                        return (
                          <tr key={med.medicineId} className="hover:bg-slate-50/50 transition">
                            <td className="px-6 py-4 font-bold text-slate-800">{med.name}</td>
                            <td className="px-6 py-4 text-slate-500 font-medium">{med.dosage}</td>
                            <td className="px-6 py-4 text-slate-700 font-semibold">{med.taken} / {med.total}</td>
                            <td className="px-6 py-4 text-right">
                              <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-extrabold border ${medColor}`}>
                                {med.adherenceRate}%
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};

export default HealthReports;
