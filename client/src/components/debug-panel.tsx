import React, { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronUp, Bug, X } from 'lucide-react';

export interface DebugLog {
  id: string;
  timestamp: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  category: 'speech' | 'audio' | 'network' | 'system';
}

interface DebugPanelProps {
  logs: DebugLog[];
  isVisible: boolean;
  onToggle: () => void;
  onClear: () => void;
  maxLogs?: number;
}

export default function DebugPanel({ 
  logs, 
  isVisible, 
  onToggle, 
  onClear, 
  maxLogs = 50 
}: DebugPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll para o último log
  useEffect(() => {
    if (isVisible && isExpanded && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, isVisible, isExpanded]);

  // Limitar número de logs para performance
  const displayLogs = logs.slice(-maxLogs);

  const getLogIcon = (type: DebugLog['type']) => {
    switch (type) {
      case 'success': return '✅';
      case 'warning': return '⚠️';
      case 'error': return '❌';
      default: return '📊';
    }
  };

  const getLogColor = (type: DebugLog['type']) => {
    switch (type) {
      case 'success': return 'text-green-600';
      case 'warning': return 'text-yellow-600';
      case 'error': return 'text-red-600';
      default: return 'text-blue-600';
    }
  };

  const getCategoryColor = (category: DebugLog['category']) => {
    switch (category) {
      case 'speech': return 'bg-purple-100 text-purple-800';
      case 'audio': return 'bg-green-100 text-green-800';
      case 'network': return 'bg-blue-100 text-blue-800';
      case 'system': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  if (!isVisible) {
    return (
      <div className="fixed bottom-4 right-4 z-50">
        <Button
          onClick={onToggle}
          variant="outline"
          size="sm"
          className="bg-white shadow-lg border-2 border-blue-200 hover:border-blue-400"
        >
          <Bug className="w-4 h-4 mr-2" />
          Debug ({logs.length})
        </Button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 bg-white border-2 border-gray-200 rounded-lg shadow-xl max-w-md w-full">
      {/* Header */}
      <div className="flex items-center justify-between p-3 bg-gray-50 border-b border-gray-200 rounded-t-lg">
        <div className="flex items-center space-x-2">
          <Bug className="w-4 h-4 text-blue-600" />
          <span className="font-semibold text-sm text-gray-700">
            📊 Debug (Últimos logs):
          </span>
          <span className="text-xs text-gray-500">
            ({displayLogs.length})
          </span>
        </div>
        <div className="flex items-center space-x-1">
          <Button
            onClick={() => setIsExpanded(!isExpanded)}
            variant="ghost"
            size="sm"
            className="p-1 h-6 w-6"
          >
            {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
          </Button>
          <Button
            onClick={onClear}
            variant="ghost"
            size="sm"
            className="p-1 h-6 w-6 text-red-500 hover:text-red-700"
            title="Limpar logs"
          >
            <X className="w-3 h-3" />
          </Button>
          <Button
            onClick={onToggle}
            variant="ghost"
            size="sm"
            className="p-1 h-6 w-6"
          >
            <X className="w-3 h-3" />
          </Button>
        </div>
      </div>

      {/* Logs Container */}
      {isExpanded ? (
        <div className="max-h-96 overflow-y-auto p-2 space-y-1">
          {displayLogs.length === 0 ? (
            <div className="text-center text-gray-500 text-sm py-4">
              Nenhum log disponível
            </div>
          ) : (
            displayLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-start space-x-2 p-2 bg-gray-50 rounded text-xs border border-gray-100"
              >
                <span className="flex-shrink-0">
                  {getLogIcon(log.type)}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2 mb-1">
                    <span className="text-gray-500 font-mono text-xs">
                      [{log.timestamp}]
                    </span>
                    <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${getCategoryColor(log.category)}`}>
                      {log.category.toUpperCase()}
                    </span>
                  </div>
                  <div className={`${getLogColor(log.type)} break-words`}>
                    {log.message}
                  </div>
                </div>
              </div>
            ))
          )}
          <div ref={logsEndRef} />
        </div>
      ) : (
        // Versão compacta - mostra os últimos 8 logs
        <div className="p-2 space-y-1 max-h-64 overflow-y-auto">
          {displayLogs.slice(-8).map((log) => (
            <div
              key={log.id}
              className="flex items-center space-x-2 text-xs"
            >
              <span className="text-gray-500 font-mono">
                [{log.timestamp}]
              </span>
              <span className="flex-shrink-0">
                {getLogIcon(log.type)}
              </span>
              <span className={`${getLogColor(log.type)} truncate flex-1`}>
                {log.message}
              </span>
            </div>
          ))}
          {displayLogs.length > 8 && (
            <div className="text-center text-gray-400 text-xs pt-1">
              ... e mais {displayLogs.length - 8} logs
            </div>
          )}
        </div>
      )}
    </div>
  );
}