import React from 'react';
import DashboardLayout from '../layouts/DashboardLayout';
import { Monitor, Download, CheckCircle, FileCode, Search, ShieldCheck } from 'lucide-react';
import { motion } from 'framer-motion';

const ExtensionPage = () => {
  const steps = [
    {
      icon: <Download className="w-6 h-6 text-blue-400" />,
      title: "Download Extension",
      desc: "Click the download button below to get the extension ZIP file."
    },
    {
      icon: <FileCode className="w-6 h-6 text-purple-400" />,
      title: "Extract the ZIP file",
      desc: "Unzip the downloaded file to a folder on your computer."
    },
    {
      icon: <Monitor className="w-6 h-6 text-emerald-400" />,
      title: "Open Extensions",
      desc: "Go to chrome://extensions/ in your browser and enable 'Developer mode' at the top right."
    },
    {
      icon: <Search className="w-6 h-6 text-amber-400" />,
      title: "Load Unpacked",
      desc: "Click 'Load unpacked' and select the unzipped folder. You're ready to go!"
    }
  ];

  return (
    <DashboardLayout title="Browser Extension">
      <div className="max-w-5xl mx-auto space-y-8">
        
        {/* Hero Section */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden bg-gradient-to-br from-blue-600/20 to-purple-600/20 rounded-3xl border border-white/10 p-8 md:p-12 text-center flex flex-col items-center"
        >
          <div className="w-20 h-20 bg-blue-500/20 rounded-2xl flex items-center justify-center mb-6 border border-blue-500/30">
            <Monitor className="w-10 h-10 text-blue-400" />
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-4">Deepfake Detection Everywhere</h1>
          <p className="text-slate-300 max-w-2xl mx-auto text-lg mb-8">
            Install our Chrome extension to analyze videos directly from your browser. 
            Perfect for social media, news sites, and video streaming platforms.
          </p>
          
          <a
            href="/deepfake-extension.zip"
            download
            className="flex items-center gap-3 px-8 py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold text-lg transition-all shadow-[0_0_30px_rgba(37,99,235,0.4)] hover:shadow-[0_0_40px_rgba(37,99,235,0.6)]"
          >
            <Download className="w-6 h-6" />
            Download Extension (ZIP)
          </a>
        </motion.div>

        {/* Features & Installation Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          {/* Features */}
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-white/5 border border-white/10 rounded-3xl p-8 backdrop-blur-md"
          >
            <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-3">
              <ShieldCheck className="w-6 h-6 text-emerald-400" />
              Key Features
            </h2>
            <ul className="space-y-4">
              {[
                "One-click analysis on any webpage",
                "Captures multiple frames for higher accuracy",
                "Integrates directly with your dashboard account",
                "Works on YouTube, Twitter, Facebook, and more",
                "Real-time processing and results overlay"
              ].map((text, i) => (
                <li key={i} className="flex items-start gap-4 p-4 rounded-xl bg-white/5 border border-white/5">
                  <CheckCircle className="w-6 h-6 text-emerald-500 shrink-0" />
                  <span className="text-slate-300">{text}</span>
                </li>
              ))}
            </ul>
          </motion.div>

          {/* Installation Guide */}
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-white/5 border border-white/10 rounded-3xl p-8 backdrop-blur-md"
          >
            <h2 className="text-2xl font-bold text-white mb-6">Installation Guide</h2>
            <div className="relative border-l-2 border-slate-700/50 ml-4 space-y-8 pb-4">
              {steps.map((step, i) => (
                <div key={i} className="relative pl-8">
                  <div className="absolute -left-[17px] top-1 w-8 h-8 rounded-full bg-[#1e293b] border-2 border-slate-700 flex items-center justify-center">
                    <span className="text-sm font-bold text-slate-300">{i + 1}</span>
                  </div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2 mb-2">
                    {step.icon}
                    {step.title}
                  </h3>
                  <p className="text-slate-400 leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          </motion.div>

        </div>
      </div>
    </DashboardLayout>
  );
};

export default ExtensionPage;
