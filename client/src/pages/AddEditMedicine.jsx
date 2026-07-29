import React, { useState, useEffect } from 'react';
import { apiRequest } from '../utils/api';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Plus, X, Upload, Calendar, Clock, Check, QrCode } from 'lucide-react';

const AddEditMedicine = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const isEditMode = !!id;
  const navigate = useNavigate();

  // Form states
  const [name, setName] = useState('');
  const [genericName, setGenericName] = useState('');
  const [dosage, setDosage] = useState('');
  const [form, setForm] = useState('tablet');
  const [totalQuantity, setTotalQuantity] = useState('30');
  const [remainingQuantity, setRemainingQuantity] = useState('30');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [instructions, setInstructions] = useState('');
  const [prescribedBy, setPrescribedBy] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [photoFile, setPhotoFile] = useState(null);

  // Schedule parameters (configurable on both add and edit)
  const [frequency, setFrequency] = useState('daily');
  const [timeInput, setTimeInput] = useState('');
  const [times, setTimes] = useState(['08:00']);
  const [daysOfWeek, setDaysOfWeek] = useState([]); // Array of 0-6
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState('');
  const [dosePerIntake, setDosePerIntake] = useState('1');
  const [hasExistingSchedule, setHasExistingSchedule] = useState(false);

  // Request statuses
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Handle autofill if redirected from QR Scan page
  useEffect(() => {
    const autofillName = searchParams.get('name');
    const autofillDosage = searchParams.get('dosage');
    const autofillInstructions = searchParams.get('instructions');
    const autofillPrescribedBy = searchParams.get('prescribedBy');

    if (autofillName) setName(autofillName);
    if (autofillDosage) setDosage(autofillDosage);
    if (autofillInstructions) setInstructions(autofillInstructions);
    if (autofillPrescribedBy) setPrescribedBy(autofillPrescribedBy);
  }, [searchParams]);

  // Load existing details if editing
  useEffect(() => {
    if (isEditMode) {
      const loadMedicineDetails = async () => {
        try {
          setLoading(true);
          const data = await apiRequest(`/medicines/${id}`);
          const med = data.medicine;
          setName(med.name);
          setGenericName(med.genericName || '');
          setDosage(med.dosage);
          setForm(med.form);
          setTotalQuantity(med.totalQuantity.toString());
          setRemainingQuantity(med.remainingQuantity.toString());
          setLowStockThreshold(med.lowStockThreshold.toString());
          setInstructions(med.instructions || '');
          setPrescribedBy(med.prescribedBy || '');
          if (med.expiryDate) {
            setExpiryDate(new Date(med.expiryDate).toISOString().split('T')[0]);
          }

          // Load existing schedule if present
          if (data.schedule) {
            const sched = data.schedule;
            setHasExistingSchedule(true);
            setFrequency(sched.frequency || 'daily');
            setTimes(sched.times || ['08:00']);
            setDaysOfWeek(sched.daysOfWeek || []);
            if (sched.startDate) {
              setStartDate(new Date(sched.startDate).toISOString().split('T')[0]);
            }
            if (sched.endDate) {
              setEndDate(new Date(sched.endDate).toISOString().split('T')[0]);
            }
            setDosePerIntake(sched.dosePerIntake?.toString() || '1');
          }
        } catch (err) {
          setError('Failed to load medication details for editing.');
          console.error(err);
        } finally {
          setLoading(false);
        }
      };
      loadMedicineDetails();
    }
  }, [id, isEditMode]);

  // Times chips handlers
  const handleAddTime = () => {
    if (timeInput && !times.includes(timeInput)) {
      setTimes([...times, timeInput].sort());
      setTimeInput('');
    }
  };

  const handleRemoveTime = (t) => {
    setTimes(times.filter(time => time !== t));
  };

  // Days of week toggles
  const handleToggleDay = (day) => {
    if (daysOfWeek.includes(day)) {
      setDaysOfWeek(daysOfWeek.filter(d => d !== day));
    } else {
      setDaysOfWeek([...daysOfWeek, day].sort());
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (times.length === 0 && !isEditMode) {
      setError('Please add at least one reminder time schedule.');
      setLoading(false);
      return;
    }

    try {
      const formData = new FormData();
      formData.append('name', name);
      formData.append('genericName', genericName);
      formData.append('dosage', dosage);
      formData.append('form', form);
      formData.append('totalQuantity', totalQuantity);
      formData.append('remainingQuantity', remainingQuantity);
      formData.append('lowStockThreshold', lowStockThreshold);
      formData.append('instructions', instructions);
      formData.append('prescribedBy', prescribedBy);
      if (expiryDate) formData.append('expiryDate', expiryDate);
      if (photoFile) formData.append('photo', photoFile);

      // Always append schedule fields (both add and edit)
      formData.append('frequency', frequency);
      formData.append('times', JSON.stringify(times));
      formData.append('daysOfWeek', JSON.stringify(daysOfWeek));
      formData.append('startDate', startDate);
      if (endDate) formData.append('endDate', endDate);
      formData.append('dosePerIntake', dosePerIntake);

      const endpoint = isEditMode ? `/medicines/${id}` : '/medicines';
      const method = isEditMode ? 'PUT' : 'POST';

      await apiRequest(endpoint, {
        method,
        body: formData
      });

      navigate('/medicines');
    } catch (err) {
      setError(err.message || 'Operation failed. Please verify parameters.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            {isEditMode ? 'Edit Medicine' : 'Add New Medicine'}
          </h1>
          <p className="text-sm text-slate-500">
            {isEditMode ? 'Update medication details and reminder schedule.' : 'Register new medication and construct reminder routines.'}
          </p>
        </div>
        {!isEditMode && (
          <button
            type="button"
            onClick={() => navigate('/scan?autofill=true')}
            className="flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 px-4 py-2 text-xs font-bold transition self-start sm:self-auto"
          >
            <QrCode size={14} /> Scan Box QR
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 p-4 border border-red-200 text-sm font-semibold text-red-600">
          {error}
        </div>
      )}

      {/* Form Container */}
      <form onSubmit={handleFormSubmit} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 md:p-8 shadow-sm">
        
        {/* Core details */}
        <div className="space-y-4">
          <h3 className="text-xs font-black text-slate-500 uppercase tracking-widest border-b pb-2">1. Medication Details</h3>
          
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600">Medicine Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Paracetamol"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Generic Name</label>
              <input
                type="text"
                placeholder="e.g. Acetaminophen"
                value={genericName}
                onChange={(e) => setGenericName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Dosage strength *</label>
              <input
                type="text"
                required
                placeholder="e.g. 500mg or 10ml"
                value={dosage}
                onChange={(e) => setDosage(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Medication Form *</label>
              <select
                value={form}
                onChange={(e) => setForm(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="tablet">Tablet</option>
                <option value="capsule">Capsule</option>
                <option value="syrup">Syrup</option>
                <option value="injection">Injection</option>
                <option value="drops">Drops</option>
              </select>
            </div>
          </div>
        </div>

        {/* Quantities & Expiry */}
        <div className="space-y-4 pt-4 border-t border-slate-100">
          <h3 className="text-xs font-black text-slate-500 uppercase tracking-widest border-b pb-2">2. Inventory & Prescriptions</h3>
          
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600">Total Quantity *</label>
              <input
                type="number"
                required
                min={0}
                value={totalQuantity}
                onChange={(e) => setTotalQuantity(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Remaining Quantity *</label>
              <input
                type="number"
                required
                min={0}
                value={remainingQuantity}
                onChange={(e) => setRemainingQuantity(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Low Stock Limit *</label>
              <input
                type="number"
                required
                min={0}
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Prescribing Doctor</label>
              <input
                type="text"
                placeholder="Dr. Smith"
                value={prescribedBy}
                onChange={(e) => setPrescribedBy(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Expiry Date</label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Medicine Photo</label>
              <div className="relative mt-1">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setPhotoFile(e.target.files[0])}
                  className="hidden"
                  id="photo-upload"
                />
                <label
                  htmlFor="photo-upload"
                  className="flex items-center gap-2 justify-center w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-600 cursor-pointer hover:bg-slate-100 transition"
                >
                  <Upload size={14} /> {photoFile ? photoFile.name : 'Upload Photo'}
                </label>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600">Medication Instructions</label>
            <textarea
              rows={2}
              placeholder="e.g. Take after food"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Schedule Routine — shown for both add and edit */}
        <div className="space-y-4 pt-4 border-t border-slate-100">
          <h3 className="text-xs font-black text-slate-500 uppercase tracking-widest border-b pb-2">
            3. {isEditMode ? 'Reminder Schedule' : 'Set Up Reminders'}
            {isEditMode && hasExistingSchedule && (
              <span className="ml-2 text-indigo-500 normal-case font-semibold">(editing existing)</span>
            )}
          </h3>
          
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600">Frequency</label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="custom">Custom (Everyday)</option>
              </select>
            </div>
            
            <div>
              <label className="block text-xs font-semibold text-slate-600">Dose Per Intake *</label>
              <input
                type="number"
                min={1}
                value={dosePerIntake}
                onChange={(e) => setDosePerIntake(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600">Start Date *</label>
              <input
                type="date"
                required={!isEditMode}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Weekly Days selection */}
          {frequency === 'weekly' && (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600">Days of the Week *</label>
              <div className="flex flex-wrap gap-2">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day, idx) => {
                  const isSelected = daysOfWeek.includes(idx);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => handleToggleDay(idx)}
                      className={`rounded-full px-3 py-1.5 text-xs font-bold transition
                        ${isSelected ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}
                      `}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Reminder Times Chip input */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-600">
              Alert / Reminder Times *
              {isEditMode && (
                <span className="ml-2 text-slate-400 font-normal normal-case">(update to change when reminders fire)</span>
              )}
            </label>
            <div className="flex items-center gap-2 max-w-xs">
              <input
                type="time"
                value={timeInput}
                onChange={(e) => setTimeInput(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-1.5 text-sm focus:border-indigo-500 focus:outline-none flex-1"
              />
              <button
                type="button"
                onClick={handleAddTime}
                className="rounded-xl bg-slate-900 text-white hover:bg-slate-800 px-4 py-2 text-xs font-bold transition shrink-0"
              >
                Add Time
              </button>
            </div>

            {/* Times list chips */}
            <div className="flex flex-wrap gap-2 pt-2">
              {times.map((t) => (
                <span
                  key={t}
                  className="flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 px-3.5 py-1 text-xs font-bold"
                >
                  <Clock size={12} /> {t}
                  <button
                    type="button"
                    onClick={() => handleRemoveTime(t)}
                    className="text-indigo-400 hover:text-indigo-700 font-bold focus:outline-none"
                  >
                    ×
                  </button>
                </span>
              ))}
              {times.length === 0 && (
                <p className="text-xs text-slate-400 italic">No timings specified. Please add a daily dose time (e.g. 08:00).</p>
              )}
            </div>
          </div>
        </div>

        {/* Submit */}
        <div className="pt-6 border-t border-slate-100 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/medicines')}
            className="rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-600 px-4 py-2.5 text-xs font-bold transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 text-xs font-bold shadow-lg shadow-indigo-100 transition disabled:opacity-50"
          >
            <Check size={16} /> {loading ? 'Saving...' : (isEditMode ? 'Update Details' : 'Register Medicine')}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddEditMedicine;
