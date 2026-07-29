import React, { useState, useEffect } from 'react';
import { apiRequest } from '../utils/api';
import { Package, AlertTriangle, ArrowRight, Check } from 'lucide-react';

const RefillReminders = () => {
  const [lowMeds, setLowMeds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  const [refillInput, setRefillInput] = useState({}); // medId -> value
  const [submitting, setSubmitting] = useState(false);

  const loadRefills = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await apiRequest('/refills');
      setLowMeds(data.lowStockMedicines || []);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch low stock medication list.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRefills();
  }, []);

  const handleRefillSubmit = async (medId) => {
    const qty = refillInput[medId];
    if (!qty || isNaN(qty) || Number(qty) <= 0) {
      alert('Please enter a valid stock quantity.');
      return;
    }

    try {
      setSubmitting(true);
      await apiRequest(`/refills/${medId}/mark-refilled`, {
        method: 'PUT',
        body: { quantity: Number(qty) }
      });
      // Clear input
      setRefillInput(prev => ({ ...prev, [medId]: '' }));
      await loadRefills();
    } catch (err) {
      alert(err.message || 'Restock submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleInputChange = (medId, val) => {
    setRefillInput(prev => ({ ...prev, [medId]: val }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Refill Reminders</h1>
        <p className="text-sm text-slate-500">Monitor inventories and restock pill packs running below warning limits.</p>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 p-4 border border-red-200 text-sm font-semibold text-red-600">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex h-48 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600" />
        </div>
      ) : lowMeds.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500 shadow-sm">
          <Package className="mx-auto mb-2 text-slate-300" size={36} />
          <p className="text-xs">Perfect! All your medication stocks are well supplied.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="text-amber-500" size={18} /> Low Stock Warnings ({lowMeds.length})
          </h2>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {lowMeds.map((med) => {
              const stockPct = med.totalQuantity > 0 ? (med.remainingQuantity / med.totalQuantity) * 100 : 0;
              return (
                <div
                  key={med._id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    {/* Med details header */}
                    <div className="flex justify-between items-start gap-4">
                      <div>
                        <h3 className="font-extrabold text-slate-800 text-base">{med.name}</h3>
                        <p className="text-xs text-slate-400 capitalize">{med.dosage} • {med.form}</p>
                      </div>
                      <span className="rounded-full bg-amber-50 border border-amber-200 text-amber-700 font-bold px-2 py-0.5 text-[10px] uppercase shrink-0">
                        {med.remainingQuantity} Left
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-amber-500 transition-all duration-300"
                          style={{ width: `${Math.min(100, stockPct)}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-400 font-medium">
                        <span>Low Stock Limit: {med.lowStockThreshold}</span>
                        <span>Capacity: {med.totalQuantity}</span>
                      </div>
                    </div>
                  </div>

                  {/* Restock trigger form */}
                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3 mt-4">
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Restock Pack</span>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={1}
                        placeholder="Quantity"
                        value={refillInput[med._id] || ''}
                        onChange={(e) => handleInputChange(med._id, e.target.value)}
                        className="w-20 rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-center focus:border-indigo-500 focus:outline-none"
                      />
                      <button
                        onClick={() => handleRefillSubmit(med._id)}
                        disabled={submitting}
                        className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-3.5 py-1.5 transition flex items-center gap-1 disabled:opacity-50"
                      >
                        <Check size={12} /> Refill
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default RefillReminders;
