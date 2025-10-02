import { useState, useCallback, useRef } from 'react';
import { DebugLog } from '@/components/debug-panel';

interface UseDebugLogsReturn {
  logs: DebugLog[];
  addLog: (message: string, type?: DebugLog['type'], category?: DebugLog['category']) => void;
  clearLogs: () => void;
  isVisible: boolean;
  toggleVisibility: () => void;
}

export function useDebugLogs(maxLogs: number = 100): UseDebugLogsReturn {
  const [logs, setLogs] = useState<DebugLog[]>([]);
  const [isVisible, setIsVisible] = useState(true); // Iniciar como visível
  const logIdCounter = useRef(0);

  const addLog = useCallback((
    message: string, 
    type: DebugLog['type'] = 'info', 
    category: DebugLog['category'] = 'system'
  ) => {
    const timestamp = new Date().toLocaleTimeString('pt-BR', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });

    const newLog: DebugLog = {
      id: `log-${++logIdCounter.current}`,
      timestamp,
      message,
      type,
      category
    };

    setLogs(prevLogs => {
      const updatedLogs = [...prevLogs, newLog];
      // Manter apenas os últimos maxLogs para performance
      return updatedLogs.slice(-maxLogs);
    });

    // Log também no console para debug adicional
    const consoleMessage = `[${timestamp}] ${category.toUpperCase()}: ${message}`;
    switch (type) {
      case 'error':
        console.error(consoleMessage);
        break;
      case 'warning':
        console.warn(consoleMessage);
        break;
      case 'success':
        console.log(`✅ ${consoleMessage}`);
        break;
      default:
        console.log(`📊 ${consoleMessage}`);
    }
  }, [maxLogs]);

  const clearLogs = useCallback(() => {
    setLogs([]);
    logIdCounter.current = 0;
  }, []);

  const toggleVisibility = useCallback(() => {
    setIsVisible(prev => !prev);
  }, []);

  return {
    logs,
    addLog,
    clearLogs,
    isVisible,
    toggleVisibility
  };
}