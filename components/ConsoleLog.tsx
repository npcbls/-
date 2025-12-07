import React, { useEffect, useRef } from 'react';
import { LogEntry } from '../types';
import { Terminal } from 'lucide-react';

interface Props {
  logs: LogEntry[];
}

const ConsoleLog: React.FC<Props> = ({ logs }) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  return (
    <div className="bg-black border border-slate-700 rounded-xl p-4 h-64 flex flex-col font-mono text-xs shadow-inner">
      <div className="flex items-center gap-2 text-slate-400 border-b border-slate-800 pb-2 mb-2">
        <Terminal size={14} />
        <span className="uppercase tracking-wider font-bold">System Log</span>
      </div>
      
      <div className="flex-1 overflow-y-auto scrollbar-hide space-y-1">
        {logs.map((log) => (
          <div key={log.id} className="flex gap-2">
            <span className="text-slate-500">[{log.timestamp}]</span>
            <span className={`
              ${log.type === 'info' ? 'text-cyan-300' : ''}
              ${log.type === 'warning' ? 'text-yellow-400' : ''}
              ${log.type === 'error' ? 'text-red-500' : ''}
              ${log.type === 'success' ? 'text-emerald-400' : ''}
            `}>
              {log.type === 'success' ? '✔ ' : '> '}
              {log.message}
            </span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
    </div>
  );
};

export default ConsoleLog;
