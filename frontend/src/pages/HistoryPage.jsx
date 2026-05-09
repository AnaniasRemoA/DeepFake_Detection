import React, { useEffect, useState } from 'react';
import DashboardLayout from '../layouts/DashboardLayout';
import api from '../services/api';
import { Clock, Search, FolderSearch, AlertTriangle, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';

const StatusBadge = ({ isFake, confidence }) => (
  <span className={`px-4 py-2 rounded-full text-xs font-bold border flex w-fit items-center gap-2 ${
    isFake 
      ? "bg-red-500/10 text-red-400 border-red-500/20" 
      : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
  }`}>
    {isFake ? <AlertTriangle className="w-3 h-3" /> : <ShieldCheck className="w-3 h-3" />}
    {isFake ? 'FAKE' : 'REAL'} ({confidence})
  </span>
);

const HistoryPage = () => {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) return;
        const response = await api.getHistory(token);
        setHistory(response.data);
      } catch (err) {
        toast.error('Failed to load history.');
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, []);

  return (
    <DashboardLayout title="Detection History">
      <div className="bg-white/5 border border-white/10 rounded-2xl backdrop-blur-md shadow-2xl overflow-hidden mt-8">
        
        {/* Header */}
        <div className="p-6 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center">
              <Clock className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-white">Past Scans</h3>
              <p className="text-sm text-slate-400">{history.length} total records</p>
            </div>
          </div>
          {/* Optional: Add search bar */}
          <div className="hidden lg:flex items-center gap-2 bg-white/5 border border-white/10 rounded-full px-4 py-2">
             <Search className="w-4 h-4 text-slate-400" />
             <input type="text" placeholder="Search files..." className="bg-transparent text-sm text-white placeholder-slate-500 focus:outline-none w-48" />
          </div>
        </div>

        {/* List */}
        <div className="p-0">
          {loading ? (
            <div className="p-8 text-center text-slate-400">Loading your history...</div>
          ) : history.length === 0 ? (
            <div className="py-24 flex flex-col items-center justify-center text-center">
              <div className="w-24 h-24 rounded-full bg-white/5 flex items-center justify-center mb-6">
                <FolderSearch className="w-10 h-10 text-slate-500" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">No History Found</h3>
              <p className="text-slate-400 max-w-sm">When you run deepfake analysis on videos, the results will appear here.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-sm font-semibold text-slate-400 bg-white/5">
                  <th className="p-4 pl-6">Filename</th>
                  <th className="p-4">Prediction</th>
                  <th className="p-4">Confidence</th>
                  <th className="p-4">Frames</th>
                  <th className="p-4 pr-6">Date</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item, index) => {
                  const isFake = item.prediction === 'Fake';
                  const confPct = (item.confidence * 100).toFixed(1) + "%";
                  // Handle timestamps properly using the backend's `timestamp` field
                  const dateStr = item.timestamp ? new Date(item.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : 'Unknown Date';
                  const timeStr = item.timestamp ? new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
                  
                  return (
                    <tr key={index} className="border-b border-white/5 hover:bg-white/5 transition-colors group">
                      <td className="p-4 pl-6 font-medium text-slate-200">
                        {item.filename || `Analysis #${index + 1}`}
                      </td>
                      <td className="p-4">
                        <StatusBadge isFake={isFake} confidence={confPct} />
                      </td>
                      <td className="p-4 text-slate-300">
                        {confPct}
                      </td>
                      <td className="p-4 text-slate-300">
                        {item.frames_analyzed || '--'}
                      </td>
                      <td className="p-4 pr-6 text-slate-400 text-sm">
                        {dateStr} <span className="opacity-50">at</span> {timeStr}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default HistoryPage;
