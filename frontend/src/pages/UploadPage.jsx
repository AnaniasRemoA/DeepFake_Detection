import React, { useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../layouts/DashboardLayout';
import api from '../services/api';
import { UploadCloud, Video, X, Loader2, Link as LinkIcon, PlaySquare } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '../utils/cn';

const UploadPage = () => {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('upload'); // 'upload' or 'youtube'
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const navigate = useNavigate();

  const onDrop = (acceptedFiles) => {
    const videoFile = acceptedFiles[0];
    if (videoFile) {
      setFile(videoFile);
      setPreview(URL.createObjectURL(videoFile));
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'video/*': ['.mp4', '.mov', '.avi']
    },
    multiple: false,
  });

  const clearFile = (e) => {
    e.stopPropagation();
    setFile(null);
    setPreview(null);
  };

  const handleAnalyze = async () => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem('token');
      let response;
      if (activeTab === 'upload') {
        if (!file) {
          toast.error('Please upload a video file.');
          setIsLoading(false);
          return;
        }
        response = await api.uploadVideo(file, token);
      } else {
        if (!youtubeUrl) {
          toast.error('Please enter a YouTube URL.');
          setIsLoading(false);
          return;
        }
        response = await api.analyzeYoutube(youtubeUrl, token);
      }
      toast.success('Analysis complete!');
      navigate('/result', { state: { result: response.data } });
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.detail || 'An error occurred during analysis.');
      setIsLoading(false);
    }
  };

  return (
    <DashboardLayout title="Analyze Video">
      <div className="max-w-3xl mx-auto mt-8">
        <div className="bg-white/5 border border-white/10 rounded-2xl p-8 backdrop-blur-md shadow-2xl">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold text-white mb-2">Upload for Detection</h2>
            <p className="text-slate-400">Upload a video or paste a YouTube link to check for deepfake manipulation.</p>
          </div>

          <div className="flex bg-white/5 rounded-xl p-1 mb-8 shadow-inner border border-white/10 w-fit mx-auto">
            <button
              onClick={() => setActiveTab('upload')}
              className={cn(
                "flex items-center gap-2 px-6 py-2.5 rounded-lg font-medium transition-all duration-300",
                activeTab === 'upload' ? "bg-purple-600 text-white shadow-lg" : "text-slate-400 hover:text-white hover:bg-white/5"
              )}
            >
              <UploadCloud className="w-5 h-5" />
              File Upload
            </button>
            <button
              onClick={() => setActiveTab('youtube')}
              className={cn(
                "flex items-center gap-2 px-6 py-2.5 rounded-lg font-medium transition-all duration-300",
                activeTab === 'youtube' ? "bg-red-600 text-white shadow-lg" : "text-slate-400 hover:text-white hover:bg-white/5"
              )}
            >
              <PlaySquare className="w-5 h-5" />
              YouTube Link
            </button>
          </div>

          {activeTab === 'upload' ? (
            !file ? (
              <div
                {...getRootProps()}
                className={cn(
                  "border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all duration-300 relative group overflow-hidden",
                  isDragActive ? "border-purple-500 bg-purple-500/10" : "border-white/20 bg-white/5 hover:border-purple-400/50 hover:bg-white/10"
                )}
              >
                <input {...getInputProps()} />
                <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-blue-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />       
                <div className="relative z-10 flex flex-col items-center gap-4">  
                  <div className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center p-4 group-hover:scale-110 transition-transform">
                    <UploadCloud className="w-8 h-8 text-purple-400" />
                  </div>
                  <div>
                    <p className="text-lg font-semibold text-white">Drag & drop your video here</p>
                    <p className="text-sm text-slate-400 mt-1">or click to browse from your computer</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="border border-white/20 rounded-2xl bg-white/5 p-6 backdrop-blur-md">
                <div className="flex items-start justify-between mb-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-purple-500/20 flex items-center justify-center text-purple-400">
                      <Video className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-white">{file.name}</h3>   
                      <p className="text-sm text-slate-400">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                    </div>
                  </div>
                  <button
                    onClick={clearFile}
                    className="p-2 rounded-lg bg-white/5 hover:bg-red-500/20 text-slate-400 hover:text-red-400 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {preview && (
                  <div className="aspect-video bg-black/50 rounded-xl overflow-hidden mb-6 border border-white/10">
                    <video src={preview} controls className="w-full h-full object-contain" />
                  </div>
                )}
              </div>
            )
          ) : (
            <div className="border border-white/20 rounded-2xl bg-white/5 p-6 text-center">
              <div className="w-16 h-16 rounded-full bg-red-500/10 text-red-500 flex items-center justify-center mx-auto mb-4">
                <PlaySquare className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">Analyze YouTube Video</h3>
              <p className="text-slate-400 mb-6">Paste the URL of the YouTube video you want to analyze.</p>
              
              <div className="relative max-w-lg mx-auto">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <LinkIcon className="h-5 w-5 text-slate-400" />
                </div>
                <input
                  type="url"
                  placeholder="https://www.youtube.com/watch?v=..."
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                  className="block w-full pl-10 pr-3 py-3 border border-white/10 rounded-xl bg-white/5 text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                />
              </div>
            </div>
          )}

          <div className="mt-8">
            <button
              onClick={handleAnalyze}
              disabled={isLoading || (activeTab === 'upload' ? !file : !youtubeUrl)}
              className="w-full relative group overflow-hidden rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 p-[1px] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-purple-600 to-blue-600 opacity-70 group-hover:opacity-100 transition-opacity blur-md" /> 
              <div className="relative flex items-center justify-center gap-2 bg-gradient-to-r from-purple-600 to-blue-600 px-8 py-4 rounded-xl text-white font-bold text-lg transition-all group-hover:bg-opacity-0">
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Analyzing Video...
                  </>
                ) : (
                  "Analyze Video Now"
                )}
              </div>
            </button>
          </div>
        </div>

      </div>
    </DashboardLayout>
  );
};

export default UploadPage;
