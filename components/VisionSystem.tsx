import React, { useEffect, useRef, useState } from 'react';
import { DroneStatus, DetectionResult, ArmTool } from '../types';
import { Scan, AlertTriangle, Target, Cpu, Layers, Zap, Ruler, Activity, Grid, CameraOff, Video, FileVideo, Hammer, Droplet, Flame, PlayCircle } from 'lucide-react';

interface Props {
  imageUrl: string;
  status: DroneStatus;
  detection: DetectionResult | null;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
  isCustomUpload?: boolean;
  customMediaType?: 'image' | 'video';
  activeTool?: ArmTool;
  onSelectTool?: (tool: ArmTool) => void;
  onActivateTool?: () => void;
}

const VisionSystem: React.FC<Props> = ({ 
    imageUrl, 
    status, 
    detection, 
    videoRef, 
    isCustomUpload,
    customMediaType,
    activeTool,
    onSelectTool,
    onActivateTool
}) => {
  const internalVideoRef = useRef<HTMLVideoElement>(null);
  const activeVideoRef = videoRef || internalVideoRef;

  const [imageError, setImageError] = useState(false);
  
  const isEngaged = status === DroneStatus.LOCKING || status === DroneStatus.DEICING;
  const isAnalyzing = status === DroneStatus.ANALYZING;
  const isLocking = status === DroneStatus.LOCKING;
  const isDeicing = status === DroneStatus.DEICING;
  
  // Robust checks
  const safeImageUrl = imageUrl || '';
  const isCamera = safeImageUrl === 'CAMERA_STREAM';
  
  // Explicitly check media type passed from parent
  const isVideoFile = isCustomUpload && customMediaType === 'video';

  // Handle Camera Stream
  useEffect(() => {
    setImageError(false); // Reset error on change
    
    let stream: MediaStream | null = null;
    if (isCamera) {
      const startCamera = async () => {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ 
            video: { facingMode: 'environment', width: { ideal: 1280 } } 
          });
          if (activeVideoRef.current) {
            activeVideoRef.current.srcObject = stream;
          }
        } catch (err) {
          console.error("Camera access denied:", err);
          setImageError(true);
        }
      };
      startCamera();
    } else if (activeVideoRef.current && activeVideoRef.current.srcObject) {
       // Clean up camera stream if switching away
       const tracks = (activeVideoRef.current.srcObject as MediaStream).getTracks();
       tracks.forEach(t => t.stop());
       activeVideoRef.current.srcObject = null;
    }

    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [imageUrl, isCamera, activeVideoRef]);

  // Determine tool icon display
  const getToolIcon = (tool: ArmTool) => {
    switch (tool) {
        case ArmTool.LASER: return <Flame size={16} />;
        case ArmTool.MECHANICAL: return <Hammer size={16} />;
        case ArmTool.CHEMICAL: return <Droplet size={16} />;
        default: return <Zap size={16} />;
    }
  };

  const riskMap: Record<string, string> = {
      'LOW': '低 (LOW)',
      'MEDIUM': '中 (MED)',
      'HIGH': '高 (HIGH)',
      'CRITICAL': '极高 (CRITICAL)'
  };

  return (
    <div className="relative w-full h-full bg-black rounded-2xl overflow-hidden border border-slate-700 shadow-2xl group">
      
      {/* Vibration container for De-icing mode */}
      <div className={`w-full h-full relative ${isDeicing ? 'animate-shake' : ''}`}>
        
        {/* Main Video Feed */}
        {isCamera ? (
          <video 
            ref={activeVideoRef}
            autoPlay 
            playsInline 
            muted
            className={`w-full h-full object-cover transition-all duration-1000 
            ${isEngaged ? 'scale-125' : 'scale-100'} 
            ${isAnalyzing ? 'blur-sm opacity-60 scale-105' : 'opacity-90'}`}
          />
        ) : isVideoFile ? (
           <video 
            ref={activeVideoRef}
            src={safeImageUrl}
            autoPlay 
            playsInline 
            loop
            muted
            controls={false}
            className={`w-full h-full object-cover transition-all duration-1000 
            ${isEngaged ? 'scale-125' : 'scale-100'} 
            ${isAnalyzing ? 'blur-sm opacity-60 scale-105' : 'opacity-90'}`}
          />
        ) : (
          !imageError && safeImageUrl ? (
            <img 
                src={safeImageUrl} 
                alt="Drone View" 
                onError={() => setImageError(true)}
                className={`w-full h-full object-cover transition-all duration-1000 
                ${isEngaged ? 'scale-125' : 'scale-100'} 
                ${isAnalyzing ? 'blur-md opacity-40 scale-105' : 'opacity-80'}`}
            />
          ) : (
             <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900 text-red-500 gap-4">
                 <CameraOff size={64} className="animate-pulse" />
                 <div className="text-xl font-mono font-bold tracking-widest border-2 border-red-500 px-4 py-2 rounded">
                     SIGNAL LOST
                 </div>
                 <p className="text-xs text-slate-500 font-mono">VIDEO FEED UNAVAILABLE</p>
             </div>
          )
        )}
        
        {/* HUD Grid Overlay */}
        <div className="absolute inset-0 pointer-events-none hud-grid opacity-30"></div>
      </div>
      
      {/* Central Crosshair / Locking Ring */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-50">
        <div className={`border border-cyan-500/30 w-64 h-64 rounded-full flex items-center justify-center transition-all duration-700
            ${isEngaged ? 'scale-50 border-red-500/80 rotate-45' : 'scale-100'}
            ${isLocking ? 'animate-pulse border-red-400' : ''}`}>
            
            {/* Locking Progress Ring */}
            {isLocking && (
                <div className="absolute inset-0 border-4 border-t-red-500 border-r-transparent border-b-transparent border-l-transparent rounded-full animate-spin"></div>
            )}
            
            <div className="w-1 h-4 bg-cyan-500/50 absolute top-0"></div>
            <div className="w-1 h-4 bg-cyan-500/50 absolute bottom-0"></div>
            <div className="w-4 h-1 bg-cyan-500/50 absolute left-0"></div>
            <div className="w-4 h-1 bg-cyan-500/50 absolute right-0"></div>
            
            {status === DroneStatus.DEICING && (
                <div className="absolute inset-0 border-2 border-red-500 rounded-full animate-ping opacity-20"></div>
            )}
        </div>
      </div>

      {/* Scanning Animation */}
      {(status === DroneStatus.PATROLLING || status === DroneStatus.ANALYZING) && (
        <div className="scan-line z-10"></div>
      )}

      {/* CNN Feature Map Visualization (Simulated Algorithm) */}
      {isAnalyzing && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-20 pointer-events-none">
            {/* Neural Matrix Animation */}
            <div className="grid grid-cols-4 gap-4 p-8 bg-black/40 backdrop-blur-sm rounded-xl border border-green-500/30 shadow-[0_0_50px_rgba(34,197,94,0.2)]">
                {Array.from({ length: 16 }).map((_, i) => (
                    <div key={i} className="w-16 h-16 bg-slate-900/90 border border-green-500/50 rounded flex flex-col items-center justify-center overflow-hidden relative">
                         {/* Animated Activation Map */}
                         <div className="absolute inset-0 bg-green-500/20 animate-pulse" style={{ animationDelay: `${i * 0.1}s`, animationDuration: '0.8s' }}></div>
                         <Grid size={12} className="text-green-600 mb-1 opacity-50" />
                         <span className="text-[8px] font-mono text-green-300">CUDA_{i}</span>
                         <span className="text-[8px] font-mono text-green-500">{(Math.random()).toFixed(3)}</span>
                    </div>
                ))}
            </div>
            
            <div className="mt-6 flex items-center gap-3 bg-black/80 px-4 py-2 rounded-full border border-green-500/50 shadow-lg">
                <Layers className="text-green-400 animate-spin-slow" size={16} />
                <span className="text-green-300 font-mono text-sm tracking-widest">Tensor Cores: 推理中...</span>
            </div>
        </div>
      )}

      {/* Top Left: Camera Info */}
      <div className="absolute top-4 left-4 z-20 flex flex-col gap-2">
        <div className="flex gap-2">
            <div className={`backdrop-blur px-3 py-1 rounded border flex items-center gap-2
                ${imageError ? 'bg-red-900/50 border-red-500' : 'bg-black/60 border-red-500/50'}`}>
                <div className={`w-2 h-2 rounded-full ${imageError ? 'bg-red-900' : 'bg-red-500 animate-pulse'}`}></div>
                <span className={`font-mono text-xs font-bold ${imageError ? 'text-red-400' : 'text-red-500'}`}>
                    {imageError ? '无信号 (NO SIGNAL)' : '实时回传 (LIVE)'}
                </span>
            </div>
            {isCamera && (
                <div className="bg-black/60 backdrop-blur px-3 py-1 rounded border border-purple-500/50 flex items-center gap-2">
                    <Video size={10} className="text-purple-400" />
                    <span className="text-purple-400 font-mono text-xs">WEBCAM_SRC</span>
                </div>
            )}
            {isVideoFile && (
                <div className="bg-black/60 backdrop-blur px-3 py-1 rounded border border-blue-500/50 flex items-center gap-2">
                    <FileVideo size={10} className="text-blue-400" />
                    <span className="text-blue-400 font-mono text-xs">VIDEO_FILE</span>
                </div>
            )}
            {!imageError && !isCamera && !isVideoFile && (
                <div className="bg-black/60 backdrop-blur px-3 py-1 rounded border border-cyan-500/50">
                    <span className="text-cyan-400 font-mono text-xs">ISO 800 | 1/2000s</span>
                </div>
            )}
        </div>
        {status === DroneStatus.ANALYZING && (
             <div className="text-green-400 font-mono text-xs animate-pulse bg-black/50 p-1 rounded border-l-2 border-green-500 pl-2">
                &gt; 加载 CUDA_KERNELS.cu<br/>
                &gt; 显存占用: 4.2GB / 8GB...
             </div>
        )}
      </div>

      {/* Top Right: GPU Load (Changed to NVIDIA Green) */}
      <div className="absolute top-4 right-4 z-20 text-right">
         <div className="bg-black/60 backdrop-blur p-2 rounded border border-slate-700 shadow-lg">
            <div className="flex items-center justify-end gap-2 text-xs font-mono text-green-400 mb-1 font-bold">
                <Cpu size={14} /> GPU0: RTX 5060
            </div>
            <div className="flex items-end gap-1 h-8">
                {[40, 65, 30, 85, 55, 90, 45, 70, 60, 80].map((h, i) => (
                    <div key={i} className="w-1 bg-green-500 animate-pulse" style={{ height: `${status === DroneStatus.ANALYZING ? Math.random() * 40 + 60 : h}%` }}></div>
                ))}
            </div>
         </div>
      </div>

      {/* Detection Bounding Box */}
      {detection && detection.hasIce && !isAnalyzing && (
        <div 
            className={`absolute z-20 border-2 transition-all duration-300
            ${isEngaged ? 'border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.5)]' : 'border-yellow-400 shadow-[0_0_10px_rgba(250,204,21,0.3)]'}`}
            style={{
                left: `${detection.boundingBox.x - (detection.boundingBox.width/2)}%`,
                top: `${detection.boundingBox.y - (detection.boundingBox.height/2)}%`,
                width: `${detection.boundingBox.width}%`,
                height: `${detection.boundingBox.height}%`
            }}
        >
            {/* Simulated Segmentation Fill */}
            <div className={`absolute inset-0 opacity-20 ${isEngaged ? 'bg-red-500 animate-pulse' : 'bg-yellow-400'}`}></div>

            {/* Corner Markers */}
            <div className="absolute -top-1 -left-1 w-2 h-2 border-t-2 border-l-2 border-current"></div>
            <div className="absolute -top-1 -right-1 w-2 h-2 border-t-2 border-r-2 border-current"></div>
            <div className="absolute -bottom-1 -left-1 w-2 h-2 border-b-2 border-l-2 border-current"></div>
            <div className="absolute -bottom-1 -right-1 w-2 h-2 border-b-2 border-r-2 border-current"></div>

            {/* Label */}
            <div className={`absolute -top-8 left-0 text-[10px] font-bold px-2 py-1 text-black flex items-center gap-2 whitespace-nowrap
                 ${isEngaged ? 'bg-red-500' : 'bg-yellow-400'}`}>
                <span>目标: {detection.iceType}</span>
                <span>置信度: {(detection.confidence * 100).toFixed(1)}%</span>
            </div>
            
            {/* Locking Reticle inside box */}
            {isEngaged && (
                 <div className="absolute inset-0 flex items-center justify-center">
                    {isLocking ? (
                        <div className="relative w-16 h-16">
                             <div className="absolute inset-0 border-t-2 border-r-2 border-red-500 rounded-full animate-spin"></div>
                             <div className="absolute inset-2 border-b-2 border-l-2 border-red-400 rounded-full animate-spin" style={{animationDirection: 'reverse'}}></div>
                        </div>
                    ) : (
                        <Target className="text-red-500 animate-spin" size={64} style={{ animationDuration: '3s' }} />
                    )}
                    
                    <div className="absolute mt-20 text-red-500 font-mono text-xs font-bold bg-black/50 px-2 rounded backdrop-blur border border-red-500/50 whitespace-nowrap">
                        {isLocking ? '逆运动学(IK)解算中...' : '目标已锁定'}
                    </div>
                 </div>
            )}
            
            {/* Range Finder Visual */}
            {isEngaged && (
                <div className="absolute -right-12 top-0 bottom-0 w-8 border-l border-red-500/50 flex flex-col justify-between text-[8px] font-mono text-red-400 pl-1">
                    <span>1.5m</span>
                    <span>1.2m</span>
                    <span>0.9m</span>
                    <div className="absolute left-0 top-1/2 w-2 h-0.5 bg-red-500"></div>
                </div>
            )}
        </div>
      )}

      {/* Bottom Information Panel (HUD) */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black via-black/90 to-transparent p-6 z-30">
        <div className="flex justify-between items-end">
            <div>
                <h2 className="text-white font-bold text-lg flex items-center gap-2 font-mono tracking-tighter">
                    <Scan className="text-cyan-400" />
                    神经网络视觉分析系统 (CNN)
                </h2>
                <div className="flex gap-4 mt-2">
                    <div className="bg-slate-800/80 px-3 py-1 rounded border border-slate-600">
                        <span className="text-slate-400 text-[10px] block uppercase">系统状态</span>
                        <span className={`text-sm font-bold font-mono ${status === DroneStatus.DEICING ? 'text-red-400 animate-pulse' : 'text-emerald-400'}`}>
                            {status}
                        </span>
                    </div>
                    {detection && detection.hasIce && (
                        <>
                            <div className="bg-slate-800/80 px-3 py-1 rounded border border-blue-500/50 shadow-[0_0_10px_rgba(59,130,246,0.2)]">
                                <span className="text-slate-400 text-[10px] block uppercase">覆冰厚度</span>
                                <span className="text-blue-300 text-sm font-bold flex items-center gap-1 font-mono">
                                    <Ruler size={12}/> {detection.iceThickness} mm
                                </span>
                            </div>
                            <div className="bg-slate-800/80 px-3 py-1 rounded border border-yellow-500/50">
                                <span className="text-slate-400 text-[10px] block uppercase">类型识别</span>
                                <span className="text-yellow-400 text-sm font-bold flex items-center gap-1 font-mono">
                                    <AlertTriangle size={12}/> {detection.iceType}
                                </span>
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* Interactive Arm Control Panel */}
            {detection && detection.hasIce && (
                <div className="flex flex-col items-end gap-2">
                    <div className="text-[10px] text-slate-400 uppercase tracking-wider mb-1">
                        武器系统控制 (WEAPON SYS)
                    </div>
                    
                    {/* Tool Selector */}
                    <div className="flex gap-1 bg-slate-900/80 p-1 rounded border border-slate-700">
                        {Object.values(ArmTool).map(tool => (
                            <button
                                key={tool}
                                onClick={() => onSelectTool?.(tool)}
                                className={`p-2 rounded flex items-center gap-2 transition-all group
                                ${activeTool === tool 
                                    ? 'bg-cyan-900/50 text-cyan-400 border border-cyan-500/50 shadow-[0_0_10px_rgba(6,182,212,0.2)]' 
                                    : 'text-slate-500 hover:bg-slate-800 hover:text-slate-300 border border-transparent'}`}
                            >
                                {getToolIcon(tool)}
                                <span className="text-[10px] font-bold font-mono hidden xl:inline">{tool.split(' ')[0]}</span> 
                            </button>
                        ))}
                    </div>

                    {/* Activate Button */}
                    <button
                        onClick={onActivateTool}
                        disabled={status === DroneStatus.DEICING || status === DroneStatus.LOCKING}
                        className={`w-full flex items-center justify-center gap-2 py-2 rounded font-bold font-mono text-xs transition-all border
                        ${status === DroneStatus.DEICING 
                            ? 'bg-red-900/20 text-red-500 border-red-500/50 cursor-not-allowed' 
                            : 'bg-red-600 hover:bg-red-500 text-white border-red-400 shadow-[0_0_15px_rgba(220,38,38,0.4)] active:scale-95'}`}
                    >
                        {status === DroneStatus.DEICING ? (
                            <>
                               <Zap size={14} className="animate-pulse" /> EXECUTING...
                            </>
                        ) : (
                            <>
                               <PlayCircle size={14} /> ENGAGE PROTOCOL
                            </>
                        )}
                    </button>
                    
                    {/* Severity / Risk Label */}
                    <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] text-slate-500">风险等级评估</span>
                         <span className={`text-[10px] font-bold font-mono px-2 py-0.5 rounded border
                            ${detection.riskLevel === 'CRITICAL' ? 'bg-red-950 text-red-500 border-red-500 animate-pulse' : 
                              detection.riskLevel === 'HIGH' ? 'bg-orange-950 text-orange-400 border-orange-500' :
                              'bg-blue-950 text-blue-400 border-blue-500'}`}>
                            {riskMap[detection.riskLevel] || detection.riskLevel}
                         </span>
                    </div>
                </div>
            )}
        </div>
      </div>
    </div>
  );
};

export default VisionSystem;