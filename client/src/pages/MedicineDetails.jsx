import React, { useState, useEffect } from 'react';
import { apiRequest } from '../utils/api';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Edit, Trash2, ShieldCheck, Printer, Calendar, Clock,
  PlusCircle, RotateCcw, AlertTriangle, ArrowLeft
} from 'lucide-react';

const MedicineDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  // Detail states
  const [med, setMed] = useState(null);
  const [schedule, setSchedule] = useState(null);
  const [logs, setLogs] = useState([]);
  
  // Interaction states
  const [refillQty, setRefillQty] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadDetails = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await apiRequest(`/medicines/${id}`);
      setMed(data.medicine);
      setSchedule(data.schedule);
      setLogs(data.logs);
    } catch (err) {
      setError('Failed to fetch medicine details.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetails();
  }, [id]);

  const handleDelete = async () => {
    if (window.confirm(`Are you sure you want to delete ${med.name}? This will remove all schedules and logs.`)) {
      try {
        setSubmitting(true);
        await apiRequest(`/medicines/${id}`, { method: 'DELETE' });
        navigate('/medicines');
      } catch (err) {
        alert(err.message || 'Failed to delete medicine');
        setSubmitting(false);
      }
    }
  };

  const handleRefillSubmit = async (e) => {
    e.preventDefault();
    if (!refillQty || isNaN(refillQty) || Number(refillQty) <= 0) {
      alert('Please enter a valid stock quantity.');
      return;
    }

    try {
      setSubmitting(true);
      await apiRequest(`/medicines/${id}/refill`, {
        method: 'PUT',
        body: { quantity: Number(refillQty) }
      });
      setRefillQty('');
      await loadDetails();
    } catch (err) {
      alert(err.message || 'Refill request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const printQrCode = () => {
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
        <head>
          <title>Print QR Code - ${med.name}</title>
          <style>
            body { font-family: sans-serif; text-align: center; padding: 40px; }
            .card { border: 2px dashed #4f46e5; border-radius: 12px; padding: 20px; display: inline-block; }
            h2 { margin: 10px 0 5px 0; color: #1e1b4b; }
            p { margin: 5px 0; color: #64748b; font-size: 14px; }
            img { width: 250px; height: 250px; }
          </style>
        </head>
        <body onload="window.print(); window.close();">
          <div class="card">
            <h2>${med.name}</h2>
            <p>${med.dosage} (${med.form})</p>
            <img src="${med.qrCodeData}" alt="QR" />
            <p>Scan to prefill details</p>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600" />
      </div>
    );
  }

  if (!med) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
        <span className="text-4xl">⚠️</span>
        <h3 className="mt-4 text-base font-bold text-slate-800">Medicine Not Found</h3>
        <p className="mt-2 text-sm text-slate-500">The medication record may have been deleted or the URL is invalid.</p>
        <Link to="/medicines" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline">
          <ArrowLeft size={12} /> Back to Vault
        </Link>
      </div>
    );
  }

  const isLowStock = med.remainingQuantity <= med.lowStockThreshold;
  const stockPct = med.totalQuantity > 0 ? (med.remainingQuantity / med.totalQuantity) * 100 : 0;

  return (
    <div className="space-y-6">
      
      {/* Back link */}
      <Link to="/medicines" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-700 transition">
        <ArrowLeft size={14} /> Back to Medicines List
      </Link>

      {error && (
        <div className="rounded-lg bg-red-50 p-4 border border-red-200 text-sm font-semibold text-red-600">
          {error}
        </div>
      )}

      {/* Main card panels */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        
        {/* Core details column */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Main Info */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-slate-100">
              <div className="flex gap-4 items-start">
                <div className="h-20 w-20 shrink-0 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-4xl overflow-hidden relative">
                  {med.photoFileId ? (
                    <img
                      src={`/api/images/${med.photoFileId}`}
                      alt={med.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    med.form === 'tablet' || med.form === 'capsule' ? '💊' :
                    med.form === 'syrup' ? '🧪' :
                    med.form === 'injection' ? '💉' : '💧'
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600 capitalize">
                      {med.form}
                    </span>
                    {isLowStock && (
                      <span className="flex items-center gap-0.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700 border border-amber-200">
                        <AlertTriangle size={12} /> Low Stock
                      </span>
                    )}
                  </div>
                  <h1 className="text-2xl font-black text-slate-900 mt-1">{med.name}</h1>
                  {med.genericName && (
                    <p className="text-xs italic text-slate-400">({med.genericName})</p>
                  )}
                  <p className="text-sm font-bold text-slate-600 mt-1">{med.dosage}</p>
                </div>
              </div>

              {/* Edit/Delete actions */}
              <div className="flex items-center gap-2">
                <Link
                  to={`/medicines/edit/${med._id}`}
                  className="rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-600 px-3 py-2 text-xs font-bold transition flex items-center gap-1"
                >
                  <Edit size={14} /> Edit
                </Link>
                <button
                  onClick={handleDelete}
                  disabled={submitting}
                  className="rounded-xl border border-red-200 hover:bg-red-50 text-red-600 px-3 py-2 text-xs font-bold transition flex items-center gap-1 disabled:opacity-50"
                >
                  <Trash2 size={14} /> Delete
                </button>
              </div>
            </div>

            {/* Grid properties */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
              <div className="space-y-4">
                <div>
                  <span className="text-xs font-semibold text-slate-400 block uppercase">Instructions</span>
                  <p className="font-bold text-slate-800 mt-0.5">{med.instructions || 'No instructions provided.'}</p>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-400 block uppercase">Prescribed By</span>
                  <p className="font-bold text-slate-800 mt-0.5">{med.prescribedBy || 'N/A'}</p>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-400 block uppercase">Expiry Date</span>
                  <p className="font-bold text-slate-800 mt-0.5">
                    {med.expiryDate ? new Date(med.expiryDate).toLocaleDateString() : 'N/A'}
                  </p>
                </div>
              </div>

              {/* Inventory details */}
              <div className="space-y-4 rounded-2xl bg-slate-50 p-5 border border-slate-200">
                <h4 className="text-xs font-black text-slate-500 uppercase tracking-wider">Inventory Status</h4>
                
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-400">Total Count:</span>
                    <span className="text-slate-700">{med.totalQuantity} items</span>
                  </div>
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-400">Remaining Count:</span>
                    <span className={isLowStock ? 'text-amber-600 font-bold' : 'text-slate-700'}>
                      {med.remainingQuantity} items
                    </span>
                  </div>
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-400">Threshold Warning:</span>
                    <span className="text-slate-700">{med.lowStockThreshold} items</span>
                  </div>
                </div>

                <div className="space-y-1 pt-2">
                  <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${isLowStock ? 'bg-amber-500' : 'bg-indigo-600'}`}
                      style={{ width: `${Math.min(100, stockPct)}%` }}
                    />
                  </div>
                </div>

                {/* Restock form */}
                <form onSubmit={handleRefillSubmit} className="flex gap-2 pt-3 border-t border-slate-200">
                  <input
                    type="number"
                    min={1}
                    required
                    value={refillQty}
                    onChange={(e) => setRefillQty(e.target.value)}
                    placeholder="Qty"
                    className="w-18 rounded-lg border border-slate-300 px-2 py-1 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs py-1 px-3 transition disabled:opacity-50"
                  >
                    Restock / Refill
                  </button>
                </form>
              </div>
            </div>
          </div>

          {/* Schedule routine info */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Calendar size={18} className="text-indigo-600" /> Active Schedule Routine
            </h3>
            
            {schedule ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm bg-slate-50 border border-slate-200 rounded-2xl p-5">
                <div className="space-y-2">
                  <div>
                    <span className="text-xs font-semibold text-slate-400 block uppercase">Frequency</span>
                    <p className="font-bold text-slate-800 capitalize">{schedule.frequency}</p>
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-400 block uppercase">Dose Dosage</span>
                    <p className="font-bold text-slate-800">{schedule.dosePerIntake} Pill(s) per Intake</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <div>
                    <span className="text-xs font-semibold text-slate-400 block uppercase">Daily Reminder Times</span>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {schedule.times.map((t) => (
                        <span key={t} className="inline-flex items-center gap-1 rounded bg-indigo-50 border border-indigo-100 text-indigo-700 px-2 py-0.5 text-xs font-bold">
                          <Clock size={10} /> {t}
                        </span>
                      ))}
                    </div>
                  </div>
                  
                  {schedule.frequency === 'weekly' && (
                    <div>
                      <span className="text-xs font-semibold text-slate-400 block uppercase">Weekly Days</span>
                      <p className="font-bold text-slate-800">
                        {schedule.daysOfWeek.map(d => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d]).join(', ')}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">No schedule routine defined for this medicine.</p>
            )}
          </div>
        </div>

        {/* Sidebar panels column */}
        <div className="space-y-6">
          
          {/* QR Code printing card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 text-center">
            <h3 className="font-bold text-slate-800 text-sm">Medicine QR Tag</h3>
            
            {med.qrCodeData ? (
              <div className="space-y-4">
                <div className="inline-block rounded-xl border border-dashed border-indigo-200 bg-indigo-50/50 p-3 shadow-inner">
                  <img src={med.qrCodeData} alt="QR" className="h-44 w-44 object-contain mx-auto" />
                </div>
                <button
                  onClick={printQrCode}
                  className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white py-2 text-xs font-bold transition"
                >
                  <Printer size={14} /> Print QR Tag
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">No QR code generated.</p>
            )}
          </div>

          {/* Adherence Timeline logs */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-slate-800 text-sm">Recent Doses Log</h3>
            
            <div className="max-h-64 overflow-y-auto space-y-3 pr-2">
              {logs.length === 0 ? (
                <p className="text-xs text-slate-400 italic text-center py-6">No intake logs recorded.</p>
              ) : (
                logs.map((log) => (
                  <div key={log._id} className="flex gap-3 text-xs leading-relaxed border-l-2 border-slate-200 pl-3 relative">
                    <span className={`absolute -left-1.5 top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white
                      ${log.status === 'taken' ? 'bg-emerald-500' :
                        log.status === 'missed' ? 'bg-red-500' :
                        log.status === 'skipped' ? 'bg-slate-400' : 'bg-amber-500'}
                    `} />
                    <div className="space-y-0.5">
                      <p className="font-semibold text-slate-800">
                        {log.status === 'taken' ? 'Taken' : log.status === 'missed' ? 'Missed' : log.status === 'skipped' ? 'Skipped' : 'Pending'}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        Scheduled: {new Date(log.scheduledTime).toLocaleDateString()} {new Date(log.scheduledTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                      {log.takenAt && (
                        <p className="text-[10px] text-emerald-600 font-medium">
                          Intake Logged: {new Date(log.takenAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MedicineDetails;
