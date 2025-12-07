import React, { useState, useEffect, useRef } from 'react';
import { DroneStatus, TelemetryData, LogEntry, DetectionResult, SimulationScenario, ArmTool } from './types';
import { SIMULATION_SCENARIOS, INITIAL_TELEMETRY, SCENARIO_CUSTOM_UPLOAD } from './constants';
import { analyzeFrame, planPath } from './services/geminiService';
import VisionSystem from './components/VisionSystem';
import TelemetryPanel from './components/TelemetryPanel';
import ConsoleLog from './components/ConsoleLog';
import { Play, Square, RefreshCw, Crosshair, MapPin, Settings, Navigation, GitGraph, Zap, Power, Upload, Monitor, Box, LayoutGrid } from 'lucide-react';

const App: React.FC = () => {
  // State
  const [status, setStatus] = useState<DroneStatus>(DroneStatus.IDLE);
  const [telemetry, setTelemetry] = useState<TelemetryData>(INITIAL_TELEMETRY);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [activeScenario, setActiveScenario] = useState<SimulationScenario>(SIMULATION_SCENARIOS[0]);
  const [detection, setDetection] = useState<DetectionResult | null>(null);
  const [tick, setTick] = useState(0); // For animations
  const [isAutoMode, setIsAutoMode] = useState(false); // Autonomous toggle
  const [rrtNodes, setRrtNodes] = useState<{x: number, y: number, parent?: number}[]>([]); // Path planning visualization
  
  // Tool Control State
  const [activeTool, setActiveTool] = useState<ArmTool>(ArmTool.MECHANICAL);
  
  // Custom Upload State
  const [customMedia, setCustomMedia] = useState<{ url: string, type: 'image' | 'video', file: File | null }>({ url: '', type: 'image', file: null });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoElementRef = useRef<HTMLVideoElement>(null); // To capture frames from video

  // Helper to add logs
  const addLog = (message: string, type: LogEntry['type'] = 'info') => {
    const entry: LogEntry = {
      id: Math.random().toString(36).substr(2, 9),
      timestamp: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
      message,
      type
    };
    setLogs(prev => [...prev.slice(-49), entry]); // Keep last 50 logs
  };

  // Initialization
  useEffect(() => {
    addLog('系统初始化序列启动...', 'system');
    setTimeout(() => addLog('检测到 GPU[0]: NVIDIA RTX 5060 Laptop (8GB)', 'info'), 300);
    setTimeout(() => addLog('初始化 CUDA 12.1 Core Engines...', 'info'), 500);
    setTimeout(() => addLog('加载 TensorRT 深度学习模型权重...', 'info'), 800);
    setTimeout(() => addLog('RTK 差分定位: 已锁定 (FIXED)', 'success'), 1200);
    setTimeout(() => addLog('系统就绪: 等待任务指令 (GPU ACCELERATED)', 'success'), 1500);
  }, []);

  // Autonomous Mission Loop
  useEffect(() => {
    if (!isAutoMode || status === DroneStatus.IDLE) return;

    let timer: number;

    const runAutoCycle = async () => {
        if (status === DroneStatus.PATROLLING) {
            // Randomly trigger scan after 3-5 seconds
            const delay = 3000 + Math.random() * 2000;
            timer = window.setTimeout(() => {
                if(isAutoMode) executeScan(true);
            }, delay);
        } else if (status === DroneStatus.DETECTED) {
            // If ice detected in auto mode, proceed to clear
            timer = window.setTimeout(() => {
                if(isAutoMode) executeDeicing();
            }, 1500);
        } else if (status === DroneStatus.ANALYZING) {
             // Wait for analysis to finish (handled by executeScan)
        }
    };

    runAutoCycle();

    return () => window.clearTimeout(timer);
  }, [status, isAutoMode]);

  // Telemetry & Physics Simulation Loop
  useEffect(() => {
    const interval = setInterval(() => {
      setTick(t => t + 1);
      setTelemetry(prev => {
        let newSpeed = prev.speed;
        let newAlt = prev.altitude;
        const newCoords = { ...prev.coordinates };
        
        // Flight Physics
        if (status === DroneStatus.PATROLLING) {
            newSpeed = Math.min(prev.speed + 1.5, 45); // Accelerate to 45 km/h
            newAlt = 15 + Math.sin(Date.now() / 2000) * 0.5; // Hover jitter
            newCoords.lat += 0.00005;
            newCoords.lng += 0.00005;
        } else if (status === DroneStatus.IDLE) {
            newSpeed = Math.max(prev.speed - 5, 0);
            newAlt = Math.max(prev.altitude - 0.5, 0);
        } else if (status === DroneStatus.DEICING || status === DroneStatus.LOCKING) {
            newSpeed = Math.max(prev.speed - 2, 0); // Slow to stop
            newAlt = 5 + Math.sin(Date.now() / 1000) * 0.1; // Stable hover
        }

        // Arm Physics
        let newArm = { ...prev.arm };
        if (status === DroneStatus.LOCKING) {
            // Move arm into position smoothly
            newArm.jointBase = moveTowards(newArm.jointBase, 45, 2);
            newArm.jointElbow = moveTowards(newArm.jointElbow, 90, 2);
            newArm.extension = moveTowards(newArm.extension, 1.2, 0.05);
            newArm.pressure = moveTowards(newArm.pressure, 800, 50); // Pre-charge pressure
        } else if (status === DroneStatus.DEICING) {
            // Working movement with vibration noise (jitter)
            newArm.jointBase = 45 + (Math.random() - 0.5) * 2; // Vibration
            newArm.jointElbow = 90 + (Math.random() - 0.5) * 2; // Vibration
            newArm.extension = 1.2 + (Math.random() - 0.5) * 0.01;
            newArm.pressure = Math.min(newArm.pressure + 20, 1500);
            newArm.tipTemp = Math.min(newArm.tipTemp + 8, 280); // Heat up fast
        } else {
            // Retract
            newArm.jointBase = moveTowards(newArm.jointBase, 0, 5);
            newArm.jointElbow = moveTowards(newArm.jointElbow, 0, 5);
            newArm.extension = moveTowards(newArm.extension, 0, 0.1);
            newArm.pressure = Math.max(newArm.pressure - 50, 0);
            newArm.tipTemp = Math.max(newArm.tipTemp - 2, 20); // Cool down
        }

        // Battery Drain
        const drain = (status !== DroneStatus.IDLE ? 0.05 : 0.01) + (status === DroneStatus.DEICING ? 0.2 : 0);
        
        return {
          ...prev,
          speed: parseFloat(newSpeed.toFixed(1)),
          altitude: parseFloat(newAlt.toFixed(1)),
          battery: Math.max(0, parseFloat((prev.battery - drain).toFixed(2))),
          coordinates: newCoords,
          arm: newArm
        };
      });
    }, 100); // 10Hz Update Rate
    return () => clearInterval(interval);
  }, [status]);

  // RRT* Path Planning Simulation Effect
  useEffect(() => {
    if (status !== DroneStatus.PATROLLING) {
        setRrtNodes([]);
        return;
    }
    const interval = setInterval(() => {
        setRrtNodes(prev => {
            // Generate random search node near the track
            const t = Date.now() / 1000;
            const baseX = 30 + (Math.sin(t)*100 + 100); // Moving search area
            const baseY = 80;
            
            const newNode = {
                x: baseX + (Math.random() - 0.5) * 60,
                y: baseY + (Math.random() - 0.5) * 60,
                parent: prev.length > 0 ? prev.length - 1 : undefined
            };
            
            const newNodes = [...prev, newNode];
            if (newNodes.length > 8) return newNodes.slice(1); // Keep trail short
            return newNodes;
        });
    }, 400);
    return () => clearInterval(interval);
  }, [status]);

  // Helper for smooth value transitions
  const moveTowards = (current: number, target: number, step: number) => {
      if (Math.abs(target - current) <= step) return target;
      return current < target ? current + step : current - step;
  }

  // Automated Path Planning Logs
  useEffect(() => {
      if (status !== DroneStatus.PATROLLING) return;
      
      const interval = setInterval(async () => {
          const pathMsg = await planPath("自主巡航中");
          addLog(`导航核心: ${pathMsg}`, 'system');
      }, 6000);
      
      return () => clearInterval(interval);
  }, [status]);

  // File Upload Logic
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      const isVideo = file.type.startsWith('video/');
      const url = URL.createObjectURL(file);

      setCustomMedia({
          url,
          type: isVideo ? 'video' : 'image',
          file
      });

      // Override active scenario to custom upload
      setActiveScenario({
          id: SCENARIO_CUSTOM_UPLOAD,
          name: '自定义文件',
          imageUrl: url,
          description: 'User uploaded content for analysis.'
      });

      addLog(`文件导入成功: ${file.name} (${isVideo ? 'VIDEO' : 'IMAGE'})`, 'success');
      setDetection(null); // Reset previous detection
      
      // Reset input so same file can be selected again
      if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const convertFileToBase64 = (file: File): Promise<string> => {
      return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.readAsDataURL(file);
          reader.onload = () => {
              const result = reader.result as string;
              // Remove the data URL prefix (e.g., "data:image/jpeg;base64,")
              const base64 = result.split(',')[1];
              resolve(base64);
          };
          reader.onerror = error => reject(error);
      });
  };

  const captureVideoFrame = (): string | null => {
      if (!videoElementRef.current) return null;
      try {
          const video = videoElementRef.current;
          const canvas = document.createElement('canvas');
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) return null;
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg');
          return dataUrl.split(',')[1];
      } catch (e) {
          console.error("Frame capture error:", e);
          return null;
      }
  };

  // Main Logic Functions
  const toggleAutoMode = () => {
      const newMode = !isAutoMode;
      setIsAutoMode(newMode);
      if (newMode) {
          addLog('全自动作业模式: 已激活 (AUTO-PILOT ENGAGED)', 'success');
          if (status === DroneStatus.IDLE) {
              startPatrol();
          }
      } else {
          addLog('全自动作业模式: 已关闭，切换至手动控制', 'warning');
      }
  };

  const startPatrol = () => {
    if (telemetry.battery < 20) {
        addLog('电量严重不足: 无法起飞', 'error');
        return;
    }
    setStatus(DroneStatus.PATROLLING);
    addLog('任务开始: 启动旋翼，沿铁路接触网执行自主路径规划', 'success');
    addLog('RRT* 算法: 生成最优作业路径中...', 'info');
    setDetection(null);
  };

  const stopPatrol = () => {
    setStatus(DroneStatus.IDLE);
    setIsAutoMode(false);
    addLog('中止: 结束任务，执行紧急着陆程序', 'warning');
  };

  const executeScan = async (isAuto = false) => {
    if (status !== DroneStatus.PATROLLING && status !== DroneStatus.DETECTED) {
        addLog('错误: 需在自主巡航模式下执行扫描', 'error');
        return;
    }
    
    setStatus(DroneStatus.ANALYZING);
    if (!isAuto) addLog('正在捕获高分辨率图像帧...', 'info');
    else addLog('自动触发: 视觉识别子系统启动', 'system');
    
    // Prepare Image Data for Gemini
    let base64Data: string | undefined = undefined;

    // Check if we are using a custom upload
    if (activeScenario.id === SCENARIO_CUSTOM_UPLOAD) {
        if (customMedia.type === 'image' && customMedia.file) {
            try {
                base64Data = await convertFileToBase64(customMedia.file);
                addLog('预处理: 图像编码完成 (Base64)', 'system');
            } catch (e) {
                addLog('错误: 图像处理失败', 'error');
            }
        } else if (customMedia.type === 'video') {
            const frame = captureVideoFrame();
            if (frame) {
                base64Data = frame;
                addLog('预处理: 视频帧提取完成', 'system');
            } else {
                addLog('警告: 视频帧捕获失败，使用模拟分析', 'warning');
            }
        }
    }

    // Simulate Calling Gemini as "CNN"
    addLog('GPU[0] RTX 5060: 执行 TensorRT 推理任务 (FP16)...', 'system');
    const result = await analyzeFrame(activeScenario.description, base64Data);
    
    setDetection(result);
    addLog(`CUDA Compute Time: ${result.processingTime}ms`, 'system');

    if (result.hasIce) {
        setStatus(DroneStatus.DETECTED);
        // Automatically select the recommended tool
        setActiveTool(result.recommendedTool);
        
        addLog(`警告: 识别到目标 - ${result.iceType}`, 'error');
        addLog(`分析结果: 风险等级 ${result.riskLevel} | 冰层厚度 ${result.iceThickness}mm`, 'warning');
        addLog(`系统推荐: ${result.recommendedTool}`, 'info');
    } else {
        setStatus(DroneStatus.PATROLLING);
        addLog('扫描结果: 线路正常，继续路径规划', 'success');
    }
  };

  const executeDeicing = async () => {
      if (!detection || !detection.hasIce) return;

      // Phase 1: Locking
      setStatus(DroneStatus.LOCKING);
      addLog('机械臂控制: 解除锁定，准备作业', 'warning');
      addLog(`目标追踪: 计算逆运动学解 (IK Solver) @ RTX 5060...`, 'system');
      
      // Delay for IK Solver simulation
      await new Promise(r => setTimeout(r, 2000));
      
      addLog('IK 解算完成: 关节配置有效', 'system');
      addLog(`锁定目标: 接触网坐标 [${detection.boundingBox.x.toFixed(1)}, ${detection.boundingBox.y.toFixed(1)}]`, 'success');
      
      await new Promise(r => setTimeout(r, 1000));

      // Phase 2: De-icing
      setStatus(DroneStatus.DEICING);
      addLog(`激活工具: ${activeTool} - 功率输出 100%`, 'warning'); // Use activeTool here
      addLog('除冰中: 实时监控表面温度...', 'info');
      
      // Simulate Work Duration
      await new Promise(r => setTimeout(r, 4000));
      
      // Phase 3: Finish
      addLog('任务完成: 接触网表面已清洁', 'success');
      setDetection(null); // Clear detection to prevent loop on same spot immediately if manual
      
      // Cool down / Return
      setStatus(DroneStatus.PATROLLING);
      addLog('恢复: 继续沿预定路线巡航', 'info');
  };

  return (
    <div className="h-screen max-h-screen bg-[#0a0f1c] text-slate-200 overflow-hidden font-inter flex flex-col">
      
      {/* Hidden File Input */}
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileUpload} 
        accept="image/*,video/*" 
        className="hidden" 
      />

      {/* Top Status Bar (Compact Header) */}
      <header className="h-12 bg-slate-950 border-b border-slate-800 flex items-center justify-between px-4 z-50 shrink-0">
        <div className="flex items-center gap-3">
             <div className="w-8 h-8 bg-cyan-600 rounded flex items-center justify-center">
                <Settings className="text-white" size={20} />
            </div>
            <div>
                 <h1 className="text-lg font-bold text-white tracking-tight leading-none">铁轨卫士 AI</h1>
                 <p className="text-[10px] text-slate-500 font-mono tracking-wider">RAILGUARD GCS V3.1 | RTX ON</p>
            </div>
        </div>

        {/* Top Center: System Mode Indicator */}
        <div className="hidden md:flex items-center gap-6">
            <div className="flex items-center gap-2">
                 <div className={`w-2 h-2 rounded-full ${status === DroneStatus.IDLE ? 'bg-slate-500' : 'bg-green-500 animate-pulse'}`}></div>
                 <span className="text-xs font-mono text-slate-400">CONNECTION: {status === DroneStatus.IDLE ? 'STANDBY' : 'ESTABLISHED'}</span>
            </div>
            <div className="flex items-center gap-2">
                 <div className={`w-2 h-2 rounded-full ${isAutoMode ? 'bg-purple-500 animate-pulse' : 'bg-slate-500'}`}></div>
                 <span className="text-xs font-mono text-slate-400">MODE: {isAutoMode ? 'AUTO-PILOT' : 'MANUAL'}</span>
            </div>
        </div>
        
        {/* Top Right: Clock/Quick Status */}
        <div className="font-mono text-xs text-slate-500">
             {new Date().toLocaleTimeString()}
        </div>
      </header>

      {/* Main Dashboard Layout (3 Columns) */}
      <main className="flex-1 overflow-hidden p-2 grid grid-cols-1 lg:grid-cols-[280px_1fr_320px] gap-2">
        
        {/* COL 1: Left Sidebar (Telemetry) */}
        <div className="bg-[#0f1623] rounded-xl border border-slate-800 p-2 flex flex-col overflow-hidden">
             <div className="flex items-center gap-2 px-2 py-2 mb-2 border-b border-slate-800/50">
                <LayoutGrid size={14} className="text-cyan-500"/>
                <span className="text-xs font-bold text-slate-300 uppercase">系统遥测 (TELEMETRY)</span>
             </div>
             <div className="flex-1 overflow-hidden">
                 <TelemetryPanel data={telemetry} />
             </div>
        </div>

        {/* COL 2: Center (Vision System) */}
        <div className="flex flex-col gap-2 overflow-hidden relative group">
             {/* Main Viewer */}
             <div className="flex-1 relative rounded-xl overflow-hidden border border-slate-700 bg-black shadow-2xl">
                <VisionSystem 
                    imageUrl={activeScenario.imageUrl} 
                    status={status}
                    detection={detection}
                    videoRef={videoElementRef}
                    isCustomUpload={activeScenario.id === SCENARIO_CUSTOM_UPLOAD}
                    customMediaType={customMedia.type}
                    activeTool={activeTool}
                    onSelectTool={setActiveTool}
                    onActivateTool={executeDeicing}
                />
                 {/* Auto Mode Overlay Indicator */}
                {isAutoMode && (
                    <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-purple-600/80 backdrop-blur text-white px-4 py-1 rounded-full text-xs font-bold font-mono border border-purple-400 shadow-lg flex items-center gap-2 z-30 animate-pulse">
                        <Zap size={12} className="fill-current"/> AUTO-PILOT ACTIVE
                    </div>
                )}
             </div>
        </div>

        {/* COL 3: Right Sidebar (Mission Control) */}
        <div className="bg-[#0f1623] rounded-xl border border-slate-800 p-2 flex flex-col gap-2 overflow-hidden">
            
            {/* 1. Map Module */}
            <div className="bg-slate-900/50 rounded-lg border border-slate-700/50 h-48 relative overflow-hidden flex flex-col">
                 <div className="absolute top-2 left-2 z-10 text-[10px] font-bold text-emerald-400 bg-black/50 px-2 rounded border border-emerald-900 flex items-center gap-1">
                    <GitGraph size={10}/> 路径规划 (NAV)
                 </div>
                 
                 <div className="flex-1 relative group">
                     {/* Fake Map Grid */}
                     <div className="absolute inset-0 hud-grid opacity-20" style={{backgroundPosition: `${tick % 40}px ${tick % 40}px`}}></div>
                     
                     <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-80">
                        {status === DroneStatus.PATROLLING && rrtNodes.map((node, i) => (
                             <g key={i}>
                                <circle cx={node.x} cy={node.y} r="1" fill="#10b981" />
                                {i > 0 && <line x1={node.x} y1={node.y} x2={rrtNodes[i-1].x} y2={rrtNodes[i-1].y} stroke="#059669" strokeWidth="0.5" opacity="0.5" />}
                             </g>
                        ))}
                        <path d="M 30 100 C 60 20, 150 20, 180 80 S 280 120, 320 60" stroke="#1e293b" strokeWidth="8" fill="none" />
                        <path d="M 30 100 C 60 20, 150 20, 180 80 S 280 120, 320 60" stroke="#06b6d4" strokeWidth="2" fill="none" strokeDasharray="4 4" className={status === DroneStatus.PATROLLING ? "animate-pulse" : "opacity-30"} />
                     </svg>
                 </div>
            </div>

            {/* 2. Control Deck (Buttons) */}
            <div className="grid grid-cols-2 gap-2 shrink-0">
                <button 
                    onClick={status === DroneStatus.IDLE ? startPatrol : stopPatrol}
                    className={`p-3 rounded-lg flex flex-col items-center justify-center gap-1 border transition-all active:scale-95
                    ${status === DroneStatus.IDLE ? 'bg-emerald-900/30 border-emerald-500/50 text-emerald-400 hover:bg-emerald-900/50' : 'bg-red-900/30 border-red-500/50 text-red-400 animate-pulse'}`}
                >
                    {status === DroneStatus.IDLE ? <Play size={20} /> : <Square size={20} fill="currentColor" />}
                    <span className="text-[10px] font-bold">{status === DroneStatus.IDLE ? '启动任务' : '紧急停机'}</span>
                </button>

                <button 
                    onClick={toggleAutoMode}
                    className={`p-3 rounded-lg flex flex-col items-center justify-center gap-1 border transition-all active:scale-95
                    ${isAutoMode ? 'bg-purple-900/30 border-purple-500/50 text-purple-400 shadow-[inset_0_0_10px_rgba(168,85,247,0.2)]' : 'bg-slate-800 border-slate-700 text-slate-400'}`}
                >
                    <Power size={20} />
                    <span className="text-[10px] font-bold">自动作业</span>
                </button>

                 <button 
                    onClick={() => executeScan(false)}
                    disabled={status !== DroneStatus.PATROLLING || isAutoMode}
                    className="bg-slate-800 hover:bg-slate-700 disabled:opacity-30 p-3 rounded-lg flex flex-col items-center justify-center gap-1 border border-slate-600 text-cyan-300 active:scale-95 transition-all"
                >
                    <RefreshCw size={20} className={status === DroneStatus.ANALYZING ? 'animate-spin' : ''} />
                    <span className="text-[10px] font-bold">视觉扫描</span>
                </button>

                 <button 
                    onClick={executeDeicing}
                    disabled={(status !== DroneStatus.DETECTED) || isAutoMode}
                    className={`p-3 rounded-lg flex flex-col items-center justify-center gap-1 border transition-all active:scale-95
                    ${status === DroneStatus.DETECTED ? 'bg-orange-900/40 border-orange-500 text-orange-400' : 'bg-slate-800 border-slate-700 text-slate-600 disabled:opacity-30'}`}
                >
                    <Crosshair size={20} className={status === DroneStatus.LOCKING ? 'animate-spin' : ''} />
                    <span className="text-[10px] font-bold">清除程序</span>
                </button>
            </div>
            
            {/* 3. Scenario & Simulation Settings */}
             <div className="bg-slate-900/30 rounded-lg p-2 border border-slate-800 shrink-0">
                <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1"><Box size={10}/> 仿真环境</span>
                    <button onClick={() => fileInputRef.current?.click()} className="text-[9px] bg-blue-900/30 text-blue-400 px-2 py-0.5 rounded border border-blue-800 flex items-center gap-1 hover:bg-blue-900/50">
                        <Upload size={8} /> 自定义
                    </button>
                </div>
                <div className="grid grid-cols-2 gap-1">
                    {SIMULATION_SCENARIOS.slice(0, 4).map(s => (
                        <button
                            key={s.id}
                            onClick={() => { setActiveScenario(s); if (status !== DroneStatus.IDLE) setDetection(null); }}
                            className={`px-2 py-1.5 rounded text-[10px] text-left truncate transition-colors border
                            ${activeScenario.id === s.id ? 'bg-cyan-950 border-cyan-700 text-cyan-400' : 'bg-slate-950 border-transparent text-slate-500 hover:bg-slate-800'}`}
                        >
                            {s.name}
                        </button>
                    ))}
                    <button
                        onClick={() => setActiveScenario(SIMULATION_SCENARIOS[4])} // Live Cam
                        className={`px-2 py-1.5 rounded text-[10px] text-left truncate transition-colors border col-span-2
                        ${activeScenario.id === 'live_cam' ? 'bg-purple-950 border-purple-700 text-purple-400' : 'bg-slate-950 border-transparent text-slate-500 hover:bg-slate-800'}`}
                    >
                        ● 启用本机摄像头 (WEBCAM)
                    </button>
                </div>
             </div>

            {/* 4. Logs (Fill Remaining Space) */}
            <div className="flex-1 overflow-hidden min-h-[100px]">
                <ConsoleLog logs={logs} />
            </div>
        </div>

      </main>
    </div>
  );
};

export default App;