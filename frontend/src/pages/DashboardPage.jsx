import React, { useEffect, useState } from 'react';
import DashboardLayout from '../layouts/DashboardLayout';
import { ShieldCheck, Video, Clock, TrendingUp } from 'lucide-react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

const StatCard = ({ icon: Icon, label, value, trend }) => (
  <div className="bg-white/5 border border-white/10 rounded-2xl p-6 backdrop-blur-md flex items-start justify-between group hover:bg-white/10 transition-colors">
    <div>
      <p className="text-slate-400 text-sm font-medium mb-1">{label}</p>        
      <h3 className="text-3xl font-bold text-white">{value}</h3>
      {trend && (
        <p className="text-emerald-400 text-sm mt-2 flex items-center gap-1">   
          <TrendingUp className="w-4 h-4" /> {trend}
        </p>
      )}
    </div>
    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-purple-500/20 to-blue-500/20 flex items-center justify-center border border-white/10 group-hover:scale-110 transition-transform">
      <Icon className="w-6 h-6 text-purple-400" />
    </div>
  </div>
);

const DashboardPage = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    videosAnalyzed: 0,
    fakesDetected: 0,
    processingTime: '0.0s'
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) return;
        const response = await api.getHistory(token);
        const data = response.data;
        
        const fakes = data.filter(item => item.prediction === 'Fake').length;
        
        // Calculate average processing time safely
        const validTimes = data.filter(item => item.process_time && item.process_time > 0);
        let avgTime = 0;
        if (validTimes.length > 0) {
          const total = validTimes.reduce((sum, item) => sum + item.process_time, 0);
          avgTime = (total / validTimes.length).toFixed(1);
        }
        
        setStats({
          videosAnalyzed: data.length,
          fakesDetected: fakes,
          processingTime: `${avgTime}s`
        });
      } catch (err) {
        console.error("Failed to fetch history for stats", err);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  return (
    <DashboardLayout title="Overview">
      <div className="space-y-6">
        {/* Welcome Section */}
        <div className="flex flex-col gap-2">
          <h2 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-white/70">
            Welcome back to DeepSafe
          </h2>
          <p className="text-slate-400">Here's what's happening with your video analyses.</p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">  
          <StatCard 
             icon={Video} 
             label="Videos Analyzed" 
             value={loading ? "..." : stats.videosAnalyzed} 
          />
          <StatCard 
             icon={ShieldCheck} 
             label="Deepfakes Detected" 
             value={loading ? "..." : stats.fakesDetected} 
          />  
          <StatCard 
             icon={Clock} 
             label="Processing Time" 
             value={loading ? "..." : stats.processingTime} 
          />
        </div>

        {/* Quick Actions */}
        <div className="mt-8 bg-white/5 border border-white/10 rounded-2xl p-8 backdrop-blur-md">
          <h3 className="text-xl font-bold text-white mb-4">Quick Actions</h3>  
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
             <div 
               onClick={() => navigate('/upload')}
               className="bg-white/5 border border-white/10 p-6 rounded-xl text-center hover:bg-white/10 transition-colors cursor-pointer group">
               <div className="w-16 h-16 mx-auto bg-gradient-to-br from-purple-500 to-blue-500 rounded-full flex items-center justify-center mb-4 group-hover:shadow-[0_0_20px_rgba(168,85,247,0.4)] transition-all">
                 <Video className="w-8 h-8 text-white" />
               </div>
               <h4 className="font-bold text-white mb-2">Analyze New Video</h4> 
               <p className="text-sm text-slate-400">Upload a file to detect deepfakes</p>
             </div>
             <div 
               onClick={() => navigate('/history')}
               className="bg-white/5 border border-white/10 p-6 rounded-xl text-center hover:bg-white/10 transition-colors cursor-pointer group">
               <div className="w-16 h-16 mx-auto bg-white/10 border border-white/20 rounded-full flex items-center justify-center mb-4 group-hover:bg-white/20 transition-all">
                 <Clock className="w-8 h-8 text-white" />
               </div>
               <h4 className="font-bold text-white mb-2">View History</h4>      
               <p className="text-sm text-slate-400">Check your past analyses</p>
             </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default DashboardPage;
