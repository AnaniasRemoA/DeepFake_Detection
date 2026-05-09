import React from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import DashboardLayout from '../layouts/DashboardLayout';
import { ShieldAlert, ShieldCheck, ArrowLeft, RotateCcw, DownloadCloud } from 'lucide-react';
import { motion } from 'framer-motion';

const ResultPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { result } = location.state || {};

  if (!result) {
    return (
      <DashboardLayout title="Analysis Result">
        <div className="flex flex-col items-center justify-center py-20">
          <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mb-4">
            <ShieldAlert className="w-8 h-8 text-red-500" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">No Result Found</h2>
          <p className="text-slate-400 mb-6">It looks like you haven't analyzed a video yet.</p>
          <Link to="/upload" className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors">
            Go to Upload
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const isFake = result.prediction === 'Fake';
  const confidence = (result.confidence * 100).toFixed(1);

  // Determine colors based on prediction
  const colorScheme = isFake ? {
    border: 'border-red-500/30',
    bg: 'bg-red-500/5',
    text: 'text-red-500',
    glow: 'shadow-[0_0_30px_rgba(239,68,68,0.2)]',
    icon: <ShieldAlert className="w-20 h-20 text-red-500" />,
    gradient: 'from-red-500/20 to-transparent'
  } : {
    border: 'border-emerald-500/30',
    bg: 'bg-emerald-500/5',
    text: 'text-emerald-400',
    glow: 'shadow-[0_0_30px_rgba(16,185,129,0.2)]',
    icon: <ShieldCheck className="w-20 h-20 text-emerald-400" />,
    gradient: 'from-emerald-500/20 to-transparent'
  };

  // SVG Circular Progress
  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (confidence / 100) * circumference;

  return (
    <DashboardLayout title="Analysis Result">
      <div className="max-w-4xl mx-auto">
        
        {/* Navigation */}
        <button 
          onClick={() => navigate('/upload')}
          className="flex items-center gap-2 text-slate-400 hover:text-white mb-8 transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          Back to Upload
        </button>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className={`relative overflow-hidden rounded-3xl border ${colorScheme.border} ${colorScheme.bg} backdrop-blur-md ${colorScheme.glow} p-8 md:p-12`}
        >
          {/* Background Gradient Effect */}
          <div className={`absolute top-0 left-0 right-0 h-32 bg-gradient-to-b ${colorScheme.gradient} opacity-50 pointer-events-none`} />

          <div className="relative z-10 flex flex-col items-center text-center">
            
            {/* Main Icon */}
            <motion.div 
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2, type: 'spring', bounce: 0.5 }}
              className="mb-6 bg-white/5 p-4 rounded-full backdrop-blur-sm border border-white/10"
            >
              {colorScheme.icon}
            </motion.div>

            {/* Verdict */}
            <h1 className="text-slate-300 font-medium tracking-widest uppercase text-sm mb-2">Verdict</h1>
            <h2 className={`text-6xl font-black tracking-tight mb-8 ${colorScheme.text}`}>
              {result.prediction}
            </h2>

            {/* Confidence Circle */}
            <div className="relative flex items-center justify-center mb-8">
              <svg className="w-40 h-40 transform -rotate-90">
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  stroke="currentColor"
                  strokeWidth="8"
                  fill="transparent"
                  className="text-white/5"
                />
                <motion.circle
                  initial={{ strokeDashoffset: circumference }}
                  animate={{ strokeDashoffset }}
                  transition={{ duration: 1.5, ease: "easeOut", delay: 0.5 }}
                  cx="80"
                  cy="80"
                  r={radius}
                  stroke="currentColor"
                  strokeWidth="8"
                  fill="transparent"
                  strokeDasharray={circumference}
                  className={colorScheme.text}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="text-3xl font-bold text-white">{confidence}%</span>
                <span className="text-xs text-slate-400 mt-1">Confidence</span>
              </div>
            </div>

            {/* Details Grid */}
            <div className="grid grid-cols-2 max-w-lg w-full gap-4 mt-4">
              <div className="bg-white/5 border border-white/10 rounded-xl p-4 flex flex-col items-center">
                <span className="text-slate-400 text-sm mb-1">Time Taken</span>
                <span className="text-white font-medium">{result.process_time || 'N/A'} s</span>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-xl p-4 flex flex-col items-center">
                <span className="text-slate-400 text-sm mb-1">Frames Analyzed</span>
                <span className="text-white font-medium">{result.frames_analyzed || 1}</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-4 mt-10">
              <button 
                onClick={() => navigate('/upload')}
                className="flex items-center gap-2 px-6 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-white font-medium transition-all"
              >
                <RotateCcw className="w-4 h-4" />
                Analyze Another
              </button>
              {/* Optional: Download Report */}
              <button 
                className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 rounded-xl text-white font-medium transition-all shadow-[0_0_20px_rgba(37,99,235,0.3)]"
              >
                <DownloadCloud className="w-4 h-4" />
                Save Report
              </button>
            </div>

          </div>
        </motion.div>
      </div>
    </DashboardLayout>
  );
};

export default ResultPage;
