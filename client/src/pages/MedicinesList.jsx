import React, { useState, useEffect } from 'react';
import { apiRequest } from '../utils/api';
import { Link } from 'react-router-dom';
import { Search, Plus, Filter, AlertTriangle, ChevronRight } from 'lucide-react';

const MedicinesList = () => {
  const [medicines, setMedicines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [formFilter, setFormFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name'); // 'name', 'qty', 'expiry'

  const loadMedicines = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await apiRequest('/medicines');
      setMedicines(data);
    } catch (err) {
      setError('Failed to load medicines list.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMedicines();
  }, []);

  const getFormEmoji = (form) => {
    switch (form) {
      case 'tablet': return '💊';
      case 'capsule': return '💊';
      case 'syrup': return '🧪';
      case 'injection': return '💉';
      case 'drops': return '💧';
      default: return '💊';
    }
  };

  // Filter & Sort logic
  const filteredMedicines = medicines
    .filter((med) => {
      const matchesSearch = med.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
        (med.genericName && med.genericName.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesForm = formFilter === 'all' || med.form === formFilter;
      return matchesSearch && matchesForm;
    })
    .sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      } else if (sortBy === 'qty') {
        return a.remainingQuantity - b.remainingQuantity;
      } else if (sortBy === 'expiry') {
        if (!a.expiryDate) return 1;
        if (!b.expiryDate) return -1;
        return new Date(a.expiryDate) - new Date(b.expiryDate);
      }
      return 0;
    });

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Medicines Vault</h1>
          <p className="text-sm text-slate-500">Configure medicines records, dosages, and stock levels.</p>
        </div>
        <Link
          to="/medicines/add"
          className="flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-indigo-100 transition inline-block self-start sm:self-auto"
        >
          <Plus size={16} /> Add Medicine
        </Link>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 p-4 border border-red-200 text-sm font-semibold text-red-600">
          {error}
        </div>
      )}

      {/* Filter and search panel */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col md:flex-row md:items-center gap-4">
        
        {/* Search */}
        <div className="relative flex-1">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
            <Search size={18} />
          </span>
          <input
            type="text"
            placeholder="Search by medicine or generic name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-10 pr-4 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        {/* Form Filter */}
        <div className="relative flex items-center gap-2">
          <Filter size={16} className="text-slate-400 hidden sm:inline" />
          <select
            value={formFilter}
            onChange={(e) => setFormFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">All Forms</option>
            <option value="tablet">Tablets</option>
            <option value="capsule">Capsules</option>
            <option value="syrup">Syrup</option>
            <option value="injection">Injection</option>
            <option value="drops">Drops</option>
          </select>
        </div>

        {/* Sort selector */}
        <div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none w-full md:w-auto"
          >
            <option value="name">Sort by Name</option>
            <option value="qty">Sort by Low Stock</option>
            <option value="expiry">Sort by Expiry Date</option>
          </select>
        </div>
      </div>

      {/* Grid container */}
      {filteredMedicines.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <span className="text-4xl">💊</span>
          <h3 className="mt-4 text-base font-bold text-slate-800">No Medicines Found</h3>
          <p className="mt-2 text-sm text-slate-500">
            {searchQuery || formFilter !== 'all' ? 'Try adjusting your search queries or filters.' : 'Add your first medicine supply to get started.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredMedicines.map((med) => {
            const isLowStock = med.remainingQuantity <= med.lowStockThreshold;
            const stockPct = med.totalQuantity > 0 ? (med.remainingQuantity / med.totalQuantity) * 100 : 0;

            return (
              <div
                key={med._id}
                className="group relative rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md hover:border-slate-300 flex flex-col justify-between"
              >
                <div>
                  {/* Photo / Icon Header */}
                  <div className="flex gap-4 items-start pb-4 border-b border-slate-50">
                    <div className="h-16 w-16 shrink-0 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-3xl overflow-hidden relative">
                      {med.photoFileId ? (
                        <img
                          src={`/api/images/${med.photoFileId}`}
                          alt={med.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        getFormEmoji(med.form)
                      )}
                    </div>
                    
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 capitalize">
                          {med.form}
                        </span>
                        {isLowStock && (
                          <span className="flex items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 border border-amber-200">
                            <AlertTriangle size={10} /> Low Stock
                          </span>
                        )}
                      </div>
                      <h3 className="font-extrabold text-slate-800 group-hover:text-indigo-600 transition truncate text-lg">
                        {med.name}
                      </h3>
                      {med.genericName && (
                        <p className="text-xs text-slate-400 truncate italic">({med.genericName})</p>
                      )}
                      <p className="text-xs font-semibold text-slate-600 mt-1">{med.dosage}</p>
                    </div>
                  </div>

                  {/* Stock Progress Bar */}
                  <div className="py-4 space-y-1.5">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-slate-400">Inventory Status:</span>
                      <span className={isLowStock ? 'text-amber-600 font-bold' : 'text-slate-700'}>
                        {med.remainingQuantity} / {med.totalQuantity} Left
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-50">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${isLowStock ? 'bg-amber-500' : 'bg-indigo-600'}`}
                        style={{ width: `${Math.min(100, stockPct)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-50 flex items-center justify-between">
                  <span className="text-[10px] text-slate-400">
                    Expiry: {med.expiryDate ? new Date(med.expiryDate).toLocaleDateString() : 'N/A'}
                  </span>
                  <Link
                    to={`/medicines/${med._id}`}
                    className="flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline"
                  >
                    Details <ChevronRight size={14} />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MedicinesList;
