import React, { useState } from 'react';
import { Download, Loader2, Database } from 'lucide-react';
import { exportDatabaseBackup } from '../lib/firestoreService';
import { User as FirebaseUser } from 'firebase/auth';

interface AdminMaintenanceProps {
  user: FirebaseUser | null;
  adminRole: string;
}

/** Maintenance: download a JSON backup of the site's content collections. */
export const AdminMaintenance: React.FC<AdminMaintenanceProps> = () => {
  const [exporting, setExporting] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  const handleExport = async () => {
    setExporting(true);
    setDone(null);
    await exportDatabaseBackup();
    setExporting(false);
    setDone(`Backup downloaded at ${new Date().toLocaleTimeString()}.`);
  };

  return (
    <div className="hero-panel p-6 space-y-4">
      <h3 className="text-sm font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
        <Database className="w-4 h-4 text-purple-400" /> Backup
      </h3>
      <p className="text-xs text-slate-400 max-w-xl">
        Downloads a JSON file with vacancies, quiz questions and sets, categories, exam profiles, syllabus pages,
        notices, announcements and the admin team (up to 500 records each). User accounts are not included.
      </p>
      <button
        onClick={() => void handleExport()}
        disabled={exporting}
        className="py-2.5 px-4 font-bold text-xs rounded-full transition flex items-center gap-1.5 bg-ink hover:bg-black text-white dark:bg-white dark:text-ink disabled:opacity-60"
      >
        {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
        <span>{exporting ? 'Preparing backup…' : 'Download backup (JSON)'}</span>
      </button>
      {done && <p className="text-xs text-emerald-400" role="status">{done}</p>}
    </div>
  );
};
