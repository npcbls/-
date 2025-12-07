import React from 'react';
import { TelemetryData } from '../types';
import { Battery, Signal, Thermometer, Navigation, Activity, GitCommit, Zap, Gauge } from 'lucide-react';

interface Props {
  data: TelemetryData;
}

const TelemetryPanel: React.FC<Props> = ({ data }) => {
  return (
    <div className="flex flex-col gap-4 h-full overflow-y-auto scrollbar-hide">
      
      {/* Battery & Power */}
      <div className="bg-slate-900/50 border border-slate-700 p-4 rounded-xl relative overflow-hidden group">
        <div className="absolute top-0 right-0 p-2 opacity-20 group-hover:opacity-40 transition-opacity">
            <Zap size={48} />
        </div>
        <h3 className="text-slate-400 text-[10px] font-bold uppercase tracking-widest mb-3 flex items-center gap-2">
            能源与动力 (POWER)
        </h3>
        <div className="flex items-end justify-between mb-2">
             <div className="flex items-center gap-2 text-3xl font-mono font-bold text-white">
                <Battery className={data.battery < 20 ? 'text-red-500' : 'text-emerald-400'} size={24} />
                {data.battery}%
             </div>
             <span className="text-xs text-slate-500 font-mono">22.4V</span>
        </div>
        {/* Battery Bar */}
        <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
            <div 
                className={`h-full transition-all duration-500 ${data.battery < 20 ? 'bg-red-500' : 'bg-emerald-500'}`}
                style={{ width: `${data.battery}%` }}
            ></div>
        </div>
      </div>

      {/* Flight Dynamics */}
      <div className="bg-slate-900/50 border border-slate-700 p-4 rounded-xl">
        <h3 className="text-cyan-400 text-[10px] font-bold uppercase tracking-widest mb-3 flex items-center gap-2">
            <Navigation size={14} /> 飞行姿态 (FLIGHT)
        </h3>
        <div className="grid grid-cols-2 gap-3">
            <div className="bg-slate-950 p-2 rounded border border-slate-800">
                <div className="text-[9px] text-slate-500 mb-1">高度 (ALT)</div>
                <div className="font-mono text-lg font-bold text-cyan-300">{data.altitude} <span className="text-xs text-slate-600">m</span></div>
            </div>
            <div className="bg-slate-950 p-2 rounded border border-slate-800">
                <div className="text-[9px] text-slate-500 mb-1">速度 (SPD)</div>
                <div className="font-mono text-lg font-bold text-cyan-300">{data.speed} <span className="text-xs text-slate-600">km/h</span></div>
            </div>
            <div className="bg-slate-950 p-2 rounded border border-slate-800 col-span-2 flex justify-between items-center">
                 <div className="flex items-center gap-2">
                    <Thermometer size={14} className="text-orange-400" />
                    <span className="text-xs text-slate-300">环境温度</span>
                 </div>
                 <span className="font-mono font-bold text-orange-300">{data.temperature}°C</span>
            </div>
        </div>
      </div>

      {/* Robotic Arm Data */}
      <div className="bg-slate-900/50 border border-slate-700 p-4 rounded-xl flex-1">
         <h3 className="text-orange-400 text-[10px] font-bold uppercase tracking-widest mb-3 flex items-center gap-2">
            <GitCommit size={14} /> 机械臂遥测 (ARM)
        </h3>
        
        <div className="space-y-3">
            {/* Pressure Gauge */}
            <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 flex items-center gap-1"><Gauge size={12}/> 液压</span>
                <span className={`font-mono text-xs font-bold ${data.arm.pressure > 50 ? "text-red-400 animate-pulse" : "text-emerald-400"}`}>
                    {data.arm.pressure.toFixed(0)} PSI
                </span>
            </div>
            
            {/* Joints */}
            <div className="space-y-2">
                 <div className="flex justify-between items-center bg-slate-800/30 p-2 rounded border-l-2 border-slate-600">
                    <span className="text-[10px] text-slate-400">J1 基座</span>
                    <span className="text-xs font-mono text-white">{data.arm.jointBase.toFixed(1)}°</span>
                 </div>
                 <div className="flex justify-between items-center bg-slate-800/30 p-2 rounded border-l-2 border-slate-600">
                    <span className="text-[10px] text-slate-400">J2 肘部</span>
                    <span className="text-xs font-mono text-white">{data.arm.jointElbow.toFixed(1)}°</span>
                 </div>
                 <div className="flex justify-between items-center bg-slate-800/30 p-2 rounded border-l-2 border-orange-500">
                    <span className="text-[10px] text-slate-400">L3 伸缩</span>
                    <span className="text-xs font-mono text-white">{data.arm.extension.toFixed(2)}m</span>
                 </div>
            </div>

            {/* Tip Temp Visual */}
            <div className="pt-2">
                 <div className="flex justify-between text-[9px] text-slate-500 mb-1">
                    <span>效应器温度</span>
                    <span>{data.arm.tipTemp.toFixed(0)}°C</span>
                </div>
                <div className="w-full bg-slate-950 h-1 rounded-full overflow-hidden">
                    <div 
                        className="h-full bg-gradient-to-r from-yellow-500 to-red-500 transition-all duration-300"
                        style={{ width: `${Math.min((data.arm.tipTemp / 300) * 100, 100)}%` }}
                    ></div>
                </div>
            </div>
        </div>
      </div>

      {/* GPS Compact */}
      <div className="bg-slate-950/80 border border-slate-800 p-3 rounded-xl flex items-center justify-between">
         <div className="flex items-center gap-2">
             <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
             <span className="text-[10px] font-bold text-slate-400">RTK GPS</span>
         </div>
         <div className="font-mono text-[10px] text-slate-500">
            {data.coordinates.lat.toFixed(5)}, {data.coordinates.lng.toFixed(5)}
         </div>
      </div>
    </div>
  );
};

export default TelemetryPanel;