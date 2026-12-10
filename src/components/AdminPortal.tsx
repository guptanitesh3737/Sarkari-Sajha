import React, { useState, useEffect } from 'react';
import {
  PlusCircle,
  FileText,
  CheckCircle2,
  ListPlus,
  Trash2,
  Edit,
  Users,
  ShieldCheck,
  Settings as SettingsIcon,
  RefreshCw,
  Globe,
  Download,
  FileSpreadsheet,
  Search,
  Archive
} from 'lucide-react';
import { Vacancy, Language } from '../types';
import { t } from '../utils/translations';
import { exportVacanciesToCSV } from '../utils/csvExport';
import { AdminAnalyticsDashboard } from './AdminAnalyticsDashboard';
import { AdminBetaObservability } from './AdminBetaObservability';
import { AdminQuestionBank } from './AdminQuestionBank';
import { AdminTeamManagement } from './AdminTeamManagement';
import { AdminNotificationManagement } from './AdminNotificationManagement';
import { AdminActivityLogsView } from './AdminActivityLogsView';
import { VacancyAdminEditorModal } from './VacancyAdminEditorModal';
import { AdminAnnouncements } from './AdminAnnouncements';
import { AdminSubscriptions } from './AdminSubscriptions';
import { AdminCoupons } from './AdminCoupons';
import { AdminMaintenance } from './AdminMaintenance';
import { AdminUsersManagement } from './AdminUsersManagement';
import {
  AdminRole,
  ManagedUser,
  AdminActivityLog,
  fetchAllUsersFromFirestore,
  updateUserRoleInFirestore,
  fetchAdminActivityLogs,
  fetchAdminDashboardMetrics,
  logAdminActivity
} from '../lib/firestoreService';
import { User as FirebaseUser } from 'firebase/auth';

interface AdminPortalProps {
  vacancies: Vacancy[];
  lang: Language;
  user: FirebaseUser | null;
  userRole: AdminRole;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onAddVacancy: (newVacancy: Vacancy) => void;
  onUpdateVacancy: (updatedVacancy: Vacancy) => void;
  onDeleteVacancy: (id: string) => void;
  onRefreshVacancies: () => void;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({
  vacancies: publicVacancies,
  lang,
  user,
  userRole,
  activeTab,
  setActiveTab,
  onAddVacancy,
  onUpdateVacancy,
  onDeleteVacancy,
  onRefreshVacancies
}) => {
  // Live Users state
  const [usersList, setUsersList] = useState<ManagedUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [updatingRoleUid, setUpdatingRoleUid] = useState<string | null>(null);

  // Activity Logs state
  const [logsList, setLogsList] = useState<AdminActivityLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  // Metrics state
  const [metrics, setMetrics] = useState<any>(null);

  // Admin vacancy list: every status (drafts, archived, expired), not just the public ones.
  const [vacancies, setVacancies] = useState<Vacancy[]>(publicVacancies);
  const [vacanciesError, setVacanciesError] = useState<string | null>(null);
  const loadAdminVacancies = async () => {
    try {
      const res = await fetch('/api/vacancies?flat=true&includeUnpublished=true&sortBy=newest');
      const data = await res.json();
      if (!res.ok || !Array.isArray(data)) throw new Error(data?.error || `HTTP ${res.status}`);
      setVacancies(data);
      setVacanciesError(null);
    } catch (err: any) {
      setVacanciesError(`Could not load the full vacancy list (${err.message}). Showing public vacancies only.`);
    }
  };
  /** Reload the admin list and the public list after any change. */
  const reloadVacancies = () => {
    void loadAdminVacancies();
    onRefreshVacancies();
  };
  useEffect(() => {
    void loadAdminVacancies();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDeleteVacancy = async (v: Vacancy) => {
    if (!window.confirm(`Delete "${v.title}" permanently? This cannot be undone. (Use Archive to just hide it.)`)) return;
    try {
      const res = await fetch(`/api/vacancies/${encodeURIComponent(v.id)}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setVacancies((prev) => prev.filter((x) => x.id !== v.id));
      onDeleteVacancy(v.id);
      reloadVacancies();
      await logAdminActivity(user?.uid || 'admin', user?.displayName || user?.email || 'Admin', 'DELETE_VACANCY', `Deleted vacancy "${v.title}" (${v.id})`);
    } catch (err: any) {
      alert(`Delete failed: ${err.message}`);
    }
  };

  // CSV Export & Vacancies search state
  const [vacancySearch, setVacancySearch] = useState('');
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  // Full Vacancy Editor Modal State (Create & Edit)
  const [editorVacancy, setEditorVacancy] = useState<Vacancy | null | undefined>(undefined); // undefined: closed, null: create, object: edit
  const [vacancyStatusFilter, setVacancyStatusFilter] = useState<string>('All');

  // Filtered vacancies for the vacancy management tab
  const getAdminHeaders = () => ({
    'Content-Type': 'application/json'
  });

  const filteredVacancies = vacancies.filter((v) => {
    if (vacancyStatusFilter !== 'All') {
      const vStatus = v.status || 'published';
      if (vStatus !== vacancyStatusFilter) return false;
    }
    if (!vacancySearch.trim()) return true;
    const q = vacancySearch.toLowerCase();
    return (
      v.title.toLowerCase().includes(q) ||
      (v.titleNp && v.titleNp.toLowerCase().includes(q)) ||
      (v.organization && v.organization.toLowerCase().includes(q)) ||
      (v.org && v.org.toLowerCase().includes(q)) ||
      (v.shortOrg && v.shortOrg.toLowerCase().includes(q)) ||
      (v.category && v.category.toLowerCase().includes(q)) ||
      (v.province && v.province.toLowerCase().includes(q)) ||
      (v.job_level && v.job_level.toLowerCase().includes(q)) ||
      (v.level && v.level.toLowerCase().includes(q)) ||
      (v.position && v.position.toLowerCase().includes(q)) ||
      (v.noticeNumber && v.noticeNumber.toLowerCase().includes(q))
    );
  });

  const handleQuickStatusChange = async (targetVacancy: Vacancy, newStatus: string) => {
    try {
      const res = await fetch(`/api/vacancies/${targetVacancy.id}/status`, {
        method: 'PATCH',
        headers: getAdminHeaders(),
        body: JSON.stringify({
          status: newStatus,
          verified_by: user?.displayName || user?.email || 'Admin Staff'
        })
      });

      if (!res.ok) {
        throw new Error('Failed to update vacancy status');
      }

      const updated = await res.json();
      setVacancies((prev) => prev.map((x) => (x.id === updated.id ? { ...x, ...updated } : x)));
      onUpdateVacancy(updated);
      reloadVacancies();
      await logAdminActivity(
        user?.uid || 'admin',
        user?.displayName || user?.email || 'Admin',
        'UPDATE_VACANCY_STATUS',
        `Changed status of "${targetVacancy.title}" to ${newStatus}`
      );
    } catch (err: any) {
      alert(err.message || 'Status transition error');
    }
  };

  const handleExportCSV = async (targetList: Vacancy[] = vacancies, label: string = 'All') => {
    if (!targetList || targetList.length === 0) {
      alert('No vacancies available to export.');
      return;
    }

    try {
      const success = exportVacanciesToCSV(targetList, `SarkariSajha_${label}_Vacancies`);
      if (success) {
        setExportFeedback(`Successfully exported ${targetList.length} vacancies as CSV!`);
        setTimeout(() => setExportFeedback(null), 4000);

        await logAdminActivity(
          user?.uid || 'admin',
          user?.displayName || user?.email || 'Admin',
          'EXPORT_VACANCIES_CSV',
          `Exported ${targetList.length} ${label.toLowerCase()} vacancies to CSV spreadsheet`
        );
      }
    } catch (err) {
      console.error('CSV export failed:', err);
      alert('Failed to generate CSV export.');
    }
  };

  // Load user management data when tab changes to 'users'
  useEffect(() => {
    if (activeTab === 'users') {
      loadUsersData();
    } else if (activeTab === 'activity_logs') {
      loadLogsData();
    } else if (activeTab === 'dashboard') {
      loadMetricsData();
    }
  }, [activeTab]);

  const loadUsersData = async () => {
    setLoadingUsers(true);
    const users = await fetchAllUsersFromFirestore();
    setUsersList(users);
    setLoadingUsers(false);
  };

  const loadLogsData = async () => {
    setLoadingLogs(true);
    const logs = await fetchAdminActivityLogs();
    setLogsList(logs);
    setLoadingLogs(false);
  };

  const loadMetricsData = async () => {
    const data = await fetchAdminDashboardMetrics();
    if (data) setMetrics(data);
  };

  const handleRoleChange = async (targetUid: string, newRole: AdminRole) => {
    if (userRole !== 'super_admin' && userRole !== 'admin') {
      alert('Only Administrators and Super Admins can alter user roles.');
      return;
    }
    if (newRole === 'super_admin' && userRole !== 'super_admin') {
      alert('Only a Super Admin can promote a user to Super Admin role.');
      return;
    }

    setUpdatingRoleUid(targetUid);
    const roleResult = await updateUserRoleInFirestore(
      targetUid,
      newRole,
      user?.uid || 'admin',
      user?.displayName || user?.email || 'Admin'
    );

    if (roleResult.success) {
      alert(`User role updated to ${newRole} successfully.`);
      loadUsersData();
    } else {
      alert(roleResult.message || 'Failed to update user role.');
    }
    setUpdatingRoleUid(null);
  };

  return (
    <div className="space-y-6">
      {/* 1. DASHBOARD OVERVIEW & ANALYTICS */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 flex items-center space-x-3">
              <div className="p-3 bg-blue-500/10 text-blue-400 rounded-lg border border-blue-500/20">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-mono">Total Candidates</p>
                <p className="text-xl font-black text-white">{metrics ? metrics.totalUsers : '—'}</p>
              </div>
            </div>

            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-lg border border-emerald-500/20">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 font-mono">Total Vacancies</p>
                  <p className="text-xl font-black text-white">{vacancies.length}</p>
                </div>
              </div>
              <button
                onClick={() => handleExportCSV(vacancies, 'All')}
                title="Export all vacancies as CSV file"
                className="p-2 bg-emerald-950/60 hover:bg-emerald-900/80 text-emerald-300 border border-emerald-800/80 rounded-full text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Export CSV</span>
              </button>
            </div>

            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 flex items-center space-x-3">
              <div className="p-3 bg-amber-500/10 text-amber-400 rounded-lg border border-amber-500/20">
                <ListPlus className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-mono">Quiz Attempts</p>
                <p className="text-xl font-black text-white">{metrics ? metrics.quizAttemptsCount : '—'}</p>
              </div>
            </div>

            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 flex items-center space-x-3">
              <div className="p-3 bg-purple-500/10 text-purple-400 rounded-lg border border-purple-500/20">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-mono">Current Admin Role</p>
                <p className="text-sm font-semibold text-slate-200">{userRole.replace('_', ' ')}</p>
              </div>
            </div>
          </div>

          {/* D3 Analytics Canvas */}
          <AdminAnalyticsDashboard vacancies={vacancies} lang={lang} />
        </div>
      )}

      {/* PHASE 18: BETA OBSERVABILITY & ERROR CONSOLE */}
      {activeTab === 'beta_observability' && (
        <AdminBetaObservability
          lang={lang}
          onOpenVacancyEditor={(vacId) => {
            const v = vacancies.find(x => x.id === vacId);
            if (v) setEditorVacancy(v);
          }}
        />
      )}

      {/* 2. VACANCIES TAB */}
      {activeTab === 'vacancies' && (
        <div className="space-y-6">
          <div className="hero-panel p-6 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <PlusCircle className="w-4 h-4 text-rose-400" /> Government Vacancy Management
            </h3>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-[11px] text-slate-400">
                Add a notice with its official source link, quota, age limits and fees. New notices can be saved as draft first.
              </p>
              <button
                onClick={() => setEditorVacancy(null)}
                className="py-2.5 px-4 font-bold text-xs rounded-full transition flex items-center gap-1.5 shadow-sm bg-ink hover:bg-black text-white dark:bg-white dark:text-ink shrink-0"
              >
                <PlusCircle className="w-4 h-4" />
                <span>New vacancy</span>
              </button>
            </div>

            {/* List Active Vacancies */}
            <div className="mt-6 border-t border-slate-800 pt-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1">
                <div>
                  <h4 className="text-xs font-bold text-slate-200 flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                    <span>Vacancy Directory Lifecycle & Management ({vacancies.length})</span>
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Live government openings published across web and mobile applets.
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {vacancySearch.trim() && (
                    <button
                      onClick={() => handleExportCSV(filteredVacancies, 'Filtered')}
                      className="py-1.5 px-3 rounded-full text-xs font-bold transition flex items-center gap-1.5 shadow-xs bg-ink hover:bg-black text-white dark:bg-white dark:text-ink"
                      title="Export only currently searched/filtered vacancies"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export Filtered ({filteredVacancies.length}) CSV</span>
                    </button>
                  )}

                  <button
                    onClick={() => handleExportCSV(vacancies, 'All')}
                    className="py-1.5 px-3.5 rounded-full text-xs font-bold transition flex items-center gap-1.5 shadow-xs bg-ink hover:bg-black text-white dark:bg-white dark:text-ink"
                    title="Export complete database of vacancies as RFC 4180 CSV with UTF-8 BOM"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export All ({vacancies.length}) CSV</span>
                  </button>
                </div>
              </div>

              {vacanciesError && (
                <div className="p-3 bg-amber-950/70 border border-amber-700/80 rounded-xl text-xs text-amber-200">{vacanciesError}</div>
              )}

              {/* Export Success Feedback Toast */}
              {exportFeedback && (
                <div className="p-3 bg-emerald-950/70 border border-emerald-700/80 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="font-semibold">{exportFeedback}</span>
                </div>
              )}

              {/* Status Filter Chips & Search Filter Bar */}
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                  {['All', 'published', 'draft', 'pending_review', 'closing_soon', 'expired', 'archived'].map((st) => (
                    <button
                      key={st}
                      onClick={() => setVacancyStatusFilter(st)}
                      className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition border ${
                        vacancyStatusFilter === st
                          ? 'border-blue-500 shadow-xs bg-ink hover:bg-black text-white dark:bg-white dark:text-ink'
                          : 'bg-slate-900 text-slate-400 border-slate-800 hover:bg-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {st === 'All' ? 'All Statuses' : st.replace('_', ' ').toUpperCase()}
                    </button>
                  ))}
                </div>

                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={vacancySearch}
                    onChange={(e) => setVacancySearch(e.target.value)}
                    placeholder="Filter by title, org, province, category, level, or notice #..."
                    className="w-full pl-9 pr-4 py-2 bg-slate-900 border border-slate-800 rounded-full text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-sky-300"
                  />
                  {vacancySearch && (
                    <button
                      onClick={() => setVacancySearch('')}
                      className="absolute right-3 top-2 text-[10px] text-slate-400 hover:text-slate-200 bg-slate-800 px-1.5 py-0.5 rounded"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Vacancy Items List */}
              <div className="space-y-2 pt-1 max-h-[460px] overflow-y-auto pr-1">
                {filteredVacancies.length === 0 ? (
                  <div className="p-6 bg-slate-900 rounded-xl border border-slate-800 text-center text-xs text-slate-400">
                    No vacancies matching current status & search filter.
                  </div>
                ) : (
                  filteredVacancies.map((v) => {
                    const currentStatus = v.status || 'published';
                    return (
                      <div key={v.id} className="bg-slate-900 p-3.5 rounded-xl border border-slate-800 hover:border-slate-700 transition flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-bold text-white truncate text-sm">{v.title}</p>
                            
                            {/* Status badge */}
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                              currentStatus === 'published' ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' :
                              currentStatus === 'draft' ? 'bg-slate-800 text-slate-300 border border-slate-700' :
                              currentStatus === 'pending_review' ? 'bg-blue-950 text-blue-300 border border-blue-800' :
                              currentStatus === 'closing_soon' ? 'bg-amber-950 text-amber-300 border border-amber-800' :
                              currentStatus === 'expired' ? 'bg-rose-950 text-rose-300 border border-rose-800' :
                              'bg-zinc-800 text-zinc-400 border border-zinc-700'
                            }`}>
                              {currentStatus.replace('_', ' ')}
                            </span>

                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                              {v.number_of_posts || v.posts || 1} Posts
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                              NPR {v.application_fee ?? v.fee ?? 0}
                            </span>
                          </div>
                          
                          <p className="text-slate-400 text-[11px] mt-1 truncate">
                            {v.organization || v.org} • {v.category} • {v.province} • Level: {v.job_level || v.level} • Deadline: {v.application_deadline || v.deadline}
                          </p>
                        </div>

                        {/* Actions: Edit, Publish/Unpublish, Archive, Delete, CSV */}
                        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                          <button
                            onClick={() => setEditorVacancy(v)}
                            className="px-2.5 py-1.5 bg-blue-950 hover:bg-blue-900 text-blue-300 rounded-full border border-blue-800 text-xs font-bold transition flex items-center gap-1"
                            title="Edit full vacancy metadata"
                          >
                            <Edit className="w-3 h-3" />
                            <span>Edit</span>
                          </button>

                          {currentStatus === 'expired' ? null : currentStatus !== 'published' && currentStatus !== 'closing_soon' ? (
                            <button
                              onClick={() => handleQuickStatusChange(v, 'published')}
                              className="px-2.5 py-1.5 bg-emerald-950 hover:bg-emerald-900 text-emerald-300 rounded-full border border-emerald-800 text-xs font-bold transition flex items-center gap-1"
                              title="Approve and publish publicly"
                            >
                              <Globe className="w-3 h-3" />
                              <span>Publish</span>
                            </button>
                          ) : (
                            <button
                              onClick={() => handleQuickStatusChange(v, 'draft')}
                              className="px-2 py-1.5 bg-amber-950 hover:bg-amber-900 text-amber-300 rounded-full border border-amber-800 text-xs font-bold transition"
                              title="Unpublish to Draft"
                            >
                              <span>Unpublish</span>
                            </button>
                          )}

                          {currentStatus !== 'archived' && (
                            <button
                              onClick={() => handleQuickStatusChange(v, 'archived')}
                              className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-400 rounded-full border border-slate-700 transition"
                              title="Archive vacancy"
                            >
                              <Archive className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            onClick={() => handleExportCSV([v], v.shortOrg || 'Single')}
                            title="Export this single vacancy as CSV"
                            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-full border border-slate-700 transition"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => void handleDeleteVacancy(v)}
                            title="Delete vacancy"
                            className="p-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-full border border-rose-500/20 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. QUESTION BANK & QUIZZES TAB */}
      {activeTab === 'quizzes' && (
        <AdminQuestionBank lang={lang} />
      )}

      {/* 4. SUPER ADMIN USER DATA MANAGEMENT TAB */}
      {activeTab === 'users' && (
        <AdminUsersManagement
          userRole={userRole}
          currentAdminUid={user?.uid || 'admin_user'}
          currentAdminEmail={user?.email || 'admin@sarkarisajha.gov.np'}
          currentAdminName={user?.displayName || user?.email || 'Super Admin'}
          lang={lang}
        />
      )}

      {/* 5. NOTIFICATIONS TAB */}
      {activeTab === 'notifications' && (
        <AdminNotificationManagement
          vacancies={vacancies}
          lang={lang}
          userRole={userRole}
        />
      )}

      {/* 7. ACTIVITY LOGS & AUDIT TAB */}
      {(activeTab === 'activity_logs' || activeTab === 'logs') && (
        <AdminActivityLogsView lang={lang} />
      )}

      {/* ANNOUNCEMENTS CMS */}
      {activeTab === 'announcements' && (
        <AdminAnnouncements user={user} adminRole={userRole} />
      )}

      {/* SUBSCRIPTIONS & MONETIZATION CMS */}
      {activeTab === 'subscriptions' && (
        <AdminSubscriptions user={user} adminRole={userRole} />
      )}

      {/* PROMOTIONAL COUPONS & VOUCHERS CMS */}
      {activeTab === 'coupons' && (
        <AdminCoupons user={user} adminRole={userRole} />
      )}

      {/* IMMUTABLE AUDIT LOGS */}
      {activeTab === 'audit_logs' && (
        <AdminActivityLogsView lang={lang} />
      )}

      {/* PRODUCTION MAINTENANCE & HYGIENE */}
      {activeTab === 'maintenance' && (
        <AdminMaintenance user={user} adminRole={userRole} />
      )}

      {/* 8. SETTINGS: live status of the services the site depends on */}
      {activeTab === 'settings' && <SystemStatusPanel />}
      {/* 9. ADMIN TEAM & PERMISSION DELEGATION TAB */}
      {activeTab === 'team' && (
        <AdminTeamManagement
          lang={lang}
          currentRole={userRole}
          userEmail={user?.email || ''}
        />
      )}

      {/* Comprehensive Vacancy Admin Editor Modal */}
      {editorVacancy !== undefined && (
        <VacancyAdminEditorModal
          vacancy={editorVacancy}
          userRole={userRole}
          adminName={user?.displayName || user?.email || 'Editorial Admin'}
          onClose={() => setEditorVacancy(undefined)}
          onSaveSuccess={(savedVac, actionLabel) => {
            if (editorVacancy?.id) {
              onUpdateVacancy(savedVac);
            } else {
              onAddVacancy(savedVac);
            }
            reloadVacancies();
            setEditorVacancy(undefined);
            logAdminActivity(
              user?.uid || 'admin',
              user?.displayName || user?.email || 'Admin',
              'VACANCY_CRUD_OPERATION',
              `${actionLabel}: ${savedVac.title} (${savedVac.id}) with status ${savedVac.status}`
            );
          }}
        />
      )}
    </div>
  );
};



type ServiceCheck = { ok: boolean; detail: string };
const SERVICE_LABELS: Record<string, string> = {
  firestore: 'Database (Firestore)',
  kv: 'API cache (Cloudflare KV)',
  r2: 'Photo storage (Cloudflare R2)',
  serviceAccount: 'Server credentials',
  email: 'Email for sign-in codes',
  turnstile: 'Bot protection (Turnstile)',
  gemini: 'Quiz explanations (Gemini)'
};

/** Settings tab: checks each backend service live via /api/admin/system-status. */
function SystemStatusPanel() {
  const [data, setData] = useState<{ checkedAt: string; projectId: string; services: Record<string, ServiceCheck> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/system-status');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setData(json);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="hero-panel p-6 space-y-4">
      <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <SettingsIcon className="w-4 h-4 text-purple-400" /> System status
        </h3>
        <button
          onClick={() => void load()}
          disabled={loading}
          className="px-3 py-1.5 rounded-full text-xs font-bold bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700 flex items-center gap-1.5 disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Check again
        </button>
      </div>
      {error && <p className="text-xs text-rose-300">Could not check status: {error}</p>}
      {data && (
        <>
          <p className="text-[11px] text-slate-400">
            Hosting: Cloudflare Workers · Firebase project <code className="text-slate-200">{data.projectId}</code> · checked{' '}
            {new Date(data.checkedAt).toLocaleTimeString()}
          </p>
          <ul className="space-y-2 text-xs">
            {Object.entries(data.services).map(([key, s]) => (
              <li key={key} className="p-3 bg-slate-900 rounded-xl border border-slate-800 flex items-center justify-between gap-3">
                <span className="font-bold text-slate-200">{SERVICE_LABELS[key] || key}</span>
                <span className={`text-right ${s.ok ? 'text-emerald-400' : 'text-amber-300'}`}>
                  {s.ok ? 'OK' : 'Needs attention'} · <span className="text-slate-400">{s.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {!data && !error && <p className="text-xs text-slate-400">Checking…</p>}
    </div>
  );
}

export default AdminPortal;
