import React, { useState, useEffect } from 'react';
import { apiRequest } from '../utils/api';
import { Users, UserPlus, Trash2, Mail, Shield, Check, AlertCircle, Clock, CheckCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const FamilyNotifications = () => {
  const { user } = useAuth();
  
  // List states
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Invite states
  const [email, setEmail] = useState('');
  const [relation, setRelation] = useState('Parent');
  const [permission, setPermission] = useState('view');
  
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [approvingId, setApprovingId] = useState(null);

  const loadFamily = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await apiRequest('/auth/family');
      setMembers(data);
    } catch (err) {
      console.error(err);
      setError('Failed to load linked family members.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFamily();
  }, []);

  const handleAddMember = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setSuccess('');

    try {
      await apiRequest('/auth/family', {
        method: 'POST',
        body: { email, relation, permission }
      });
      setSuccess('Invite sent! Waiting for the family member to approve.');
      setEmail('');
      await loadFamily();
    } catch (err) {
      setError(err.message || 'Failed to link member. Verify email is registered.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveMember = async (initiatorId) => {
    setApprovingId(initiatorId);
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/auth/family/${initiatorId}/approve`, { method: 'PUT' });
      setSuccess('Family member approved successfully!');
      await loadFamily();
    } catch (err) {
      setError(err.message || 'Failed to approve family member.');
    } finally {
      setApprovingId(null);
    }
  };

  const handleRemoveMember = async (memberId) => {
    if (window.confirm('Are you sure you want to disconnect this family member link? Both users will lose visibility.')) {
      try {
        await apiRequest(`/auth/family/${memberId}`, { method: 'DELETE' });
        await loadFamily();
      } catch (err) {
        alert(err.message || 'Failed to remove relationship.');
      }
    }
  };

  // Partition members into approved vs pending
  const approvedMembers = members.filter(m => m.status === 'approved');
  const pendingMembers = members.filter(m => m.status === 'pending');

  // A member is "awaiting my approval" if I did NOT initiate it
  const isAwaitingMyApproval = (member) => {
    if (!user || !member.initiatedBy) return false;
    const initiatedById = member.initiatedBy._id || member.initiatedBy;
    return initiatedById.toString() !== user._id && member.status === 'pending';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Family Share</h1>
        <p className="text-sm text-slate-500">Add family members or caregivers to share real-time missed dose alerts via SMS & WhatsApp.</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left Form: Add Caregiver */}
        <div className="lg:col-span-1">
          <form onSubmit={handleAddMember} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1.5 border-b pb-2">
              <UserPlus size={16} className="text-indigo-600" /> Link Family / Caregiver
            </h3>

            {error && (
              <div className="rounded-lg bg-red-50 p-3 border border-red-200 text-xs font-semibold text-red-600">
                {error}
              </div>
            )}
            {success && (
              <div className="rounded-lg bg-emerald-50 p-3 border border-emerald-200 text-xs font-semibold text-emerald-700">
                {success}
              </div>
            )}

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-500 uppercase tracking-wider">Registered Email *</label>
                <div className="relative mt-1">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Mail size={14} />
                  </span>
                  <input
                    type="email"
                    required
                    placeholder="caregiver@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-500 uppercase tracking-wider">Relation *</label>
                <select
                  value={relation}
                  onChange={(e) => setRelation(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 py-2 px-3 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="Parent">Parent</option>
                  <option value="Spouse">Spouse</option>
                  <option value="Sibling">Sibling</option>
                  <option value="Child">Child</option>
                  <option value="Doctor">Doctor</option>
                  <option value="Caregiver">Caregiver</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-500 uppercase tracking-wider">Permissions *</label>
                <select
                  value={permission}
                  onChange={(e) => setPermission(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 py-2 px-3 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="view">View Only (Dashboard & stats)</option>
                  <option value="manage">Manage (Can edit/add pills)</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs py-2.5 shadow-md shadow-indigo-100 transition disabled:opacity-50"
            >
              <Check size={14} /> {submitting ? 'Sending invite...' : 'Send Link Invite'}
            </button>
          </form>
        </div>

        {/* Right Content: Family List */}
        <div className="lg:col-span-2 space-y-6">

          {/* Pending Approvals */}
          {pendingMembers.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-base font-bold text-amber-700 flex items-center gap-2">
                <Clock size={16} className="text-amber-500" /> Pending Requests
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {pendingMembers.map((member) => {
                  const awaitingApproval = isAwaitingMyApproval(member);
                  const initiatorId = member.initiatedBy?._id || member.initiatedBy;
                  return (
                    <div
                      key={member.userId._id}
                      className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-center justify-between gap-3 shadow-sm"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-amber-100 font-bold text-amber-700 flex items-center justify-center uppercase text-sm border border-amber-200 shrink-0">
                          {member.userId.name.charAt(0)}
                        </div>
                        <div>
                          <h4 className="font-extrabold text-slate-800 text-sm">{member.userId.name}</h4>
                          <p className="text-[10px] text-slate-500 capitalize">
                            {member.relation} • {member.userId.role}
                          </p>
                          <span className="inline-flex items-center gap-0.5 mt-1 bg-amber-100 text-amber-700 rounded px-1.5 py-0.5 text-[9px] font-bold">
                            <Clock size={9} /> {awaitingApproval ? 'Awaiting your approval' : 'Invite sent — pending their response'}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5 shrink-0">
                        {awaitingApproval ? (
                          <>
                            <button
                              onClick={() => handleApproveMember(initiatorId)}
                              disabled={approvingId === initiatorId}
                              className="flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold px-2.5 py-1.5 transition disabled:opacity-50"
                            >
                              <CheckCircle size={11} /> {approvingId === initiatorId ? '...' : 'Approve'}
                            </button>
                            <button
                              onClick={() => handleRemoveMember(member.userId._id)}
                              className="flex items-center gap-1 rounded-lg border border-red-200 hover:bg-red-50 text-red-500 text-[10px] font-bold px-2.5 py-1.5 transition"
                            >
                              <Trash2 size={11} /> Decline
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => handleRemoveMember(member.userId._id)}
                            className="rounded-xl border border-red-100 hover:bg-red-50 text-red-500 p-2 transition"
                            title="Cancel invite"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Active Connections */}
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Users size={18} className="text-indigo-600" /> Active Family Connections
            </h2>

            {loading ? (
              <div className="flex h-32 items-center justify-center">
                <div className="h-6 w-6 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600" />
              </div>
            ) : approvedMembers.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500">
                <Users size={32} className="mx-auto mb-2 text-slate-300" />
                <p className="text-xs">No approved family connections yet. Send an invite and wait for approval.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {approvedMembers.map((member) => (
                  <div
                    key={member.userId._id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 flex items-center justify-between gap-4 shadow-sm"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-indigo-50 font-bold text-indigo-600 flex items-center justify-center uppercase text-sm border border-indigo-100 shrink-0">
                        {member.userId.name.charAt(0)}
                      </div>
                      <div>
                        <h4 className="font-extrabold text-slate-800 text-sm">{member.userId.name}</h4>
                        <p className="text-[10px] text-slate-400 capitalize">
                          {member.relation} • {member.userId.role}
                        </p>
                        <div className="flex items-center gap-1 mt-1">
                          <span className="inline-flex items-center gap-0.5 bg-slate-100 text-slate-500 rounded px-1.5 py-0.5 text-[9px] font-bold">
                            <Shield size={10} /> {member.permission === 'manage' ? 'Manage' : 'View only'}
                          </span>
                          <span className="inline-flex items-center gap-0.5 bg-emerald-50 text-emerald-700 rounded px-1.5 py-0.5 text-[9px] font-bold">
                            <CheckCircle size={9} /> Active
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => handleRemoveMember(member.userId._id)}
                      className="rounded-xl border border-red-100 hover:bg-red-50 text-red-500 p-2 transition"
                      title="Disconnect"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default FamilyNotifications;
