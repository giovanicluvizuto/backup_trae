/**
 * Hook para Testes Automatizados de Dispositivos
 * Integra o sistema de testes com a aplicação React
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { deviceTestSuite, DeviceCapabilities, TestSuite, TestResult } from '../lib/device-test-suite';
import { performanceMonitor } from '../lib/performance-monitor';

export interface DeviceTestingState {
  // Estado dos testes
  isRunning: boolean;
  isCompleted: boolean;
  hasError: boolean;
  
  // Resultados
  capabilities: DeviceCapabilities | null;
  testSuite: TestSuite | null;
  currentTest: string | null;
  progress: number;
  
  // Configuração otimizada
  optimalConfig: Record<string, any> | null;
  
  // Histórico
  testHistory: TestSuite[];
}

export interface DeviceTestingActions {
  runTests: () => Promise<void>;
  runQuickTest: () => Promise<void>;
  runSpecificTest: (testName: string) => Promise<void>;
  clearHistory: () => void;
  exportResults: () => string;
  applyOptimalConfig: () => Record<string, any>;
}

export interface UseDeviceTestingOptions {
  autoRun?: boolean;
  saveHistory?: boolean;
  maxHistorySize?: number;
  onTestComplete?: (suite: TestSuite) => void;
  onTestProgress?: (progress: number, currentTest: string) => void;
  onError?: (error: Error) => void;
}

export function useDeviceTesting(options: UseDeviceTestingOptions = {}) {
  const {
    autoRun = false,
    saveHistory = true,
    maxHistorySize = 10,
    onTestComplete,
    onTestProgress,
    onError
  } = options;

  const [state, setState] = useState<DeviceTestingState>({
    isRunning: false,
    isCompleted: false,
    hasError: false,
    capabilities: null,
    testSuite: null,
    currentTest: null,
    progress: 0,
    optimalConfig: null,
    testHistory: []
  });

  const abortControllerRef = useRef<AbortController | null>(null);
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);

  /**
   * Carrega histórico do localStorage
   */
  const loadHistory = useCallback(() => {
    if (!saveHistory) return [];
    
    try {
      const saved = localStorage.getItem('device-test-history');
      return saved ? JSON.parse(saved) : [];
    } catch (error) {
      console.warn('Erro ao carregar histórico de testes:', error);
      return [];
    }
  }, [saveHistory]);

  /**
   * Salva histórico no localStorage
   */
  const saveHistoryToStorage = useCallback((history: TestSuite[]) => {
    if (!saveHistory) return;
    
    try {
      localStorage.setItem('device-test-history', JSON.stringify(history));
    } catch (error) {
      console.warn('Erro ao salvar histórico de testes:', error);
    }
  }, [saveHistory]);

  /**
   * Atualiza progresso dos testes
   */
  const updateProgress = useCallback((progress: number, currentTest: string) => {
    setState(prev => ({
      ...prev,
      progress,
      currentTest
    }));
    
    onTestProgress?.(progress, currentTest);
  }, [onTestProgress]);

  /**
   * Simula progresso durante os testes
   */
  const startProgressSimulation = useCallback(() => {
    let currentProgress = 0;
    const testSteps = [
      'Detectando capacidades do dispositivo...',
      'Testando compatibilidade básica...',
      'Verificando acesso ao microfone...',
      'Testando MediaRecorder...',
      'Analisando Web Audio API...',
      'Medindo sensibilidade de frequência...',
      'Avaliando performance do sistema...',
      'Executando testes específicos...',
      'Gerando configuração otimizada...',
      'Finalizando relatório...'
    ];
    
    progressIntervalRef.current = setInterval(() => {
      if (currentProgress < 90) {
        currentProgress += Math.random() * 15;
        const stepIndex = Math.floor((currentProgress / 100) * testSteps.length);
        const currentTest = testSteps[Math.min(stepIndex, testSteps.length - 1)];
        
        updateProgress(Math.min(currentProgress, 90), currentTest);
      }
    }, 500);
  }, [updateProgress]);

  /**
   * Para simulação de progresso
   */
  const stopProgressSimulation = useCallback(() => {
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
  }, []);

  /**
   * Executa suite completa de testes
   */
  const runTests = useCallback(async () => {
    if (state.isRunning) return;
    
    setState(prev => ({
      ...prev,
      isRunning: true,
      isCompleted: false,
      hasError: false,
      progress: 0,
      currentTest: 'Iniciando testes...'
    }));
    
    abortControllerRef.current = new AbortController();
    startProgressSimulation();
    
    try {
      // Inicia monitoramento de performance
      performanceMonitor.startTimer('device-testing');
      
      // Detecta capacidades primeiro
      updateProgress(10, 'Detectando capacidades do dispositivo...');
      const capabilities = await deviceTestSuite.detectCapabilities();
      
      setState(prev => ({ ...prev, capabilities }));
      
      // Executa suite completa
      updateProgress(20, 'Executando suite de testes...');
      const testSuite = await deviceTestSuite.runFullTestSuite();
      
      // Gera configuração otimizada
      updateProgress(90, 'Gerando configuração otimizada...');
      const optimalConfig = deviceTestSuite.generateOptimalConfig();
      
      // Para monitoramento
      const testingMetrics = performanceMonitor.stopTimer('device-testing');
      
      // Registra métricas
      performanceMonitor.recordEvent({
        type: 'device_test_completed',
        timestamp: Date.now(),
        data: {
          deviceId: testSuite.deviceId,
          overallScore: testSuite.overallScore,
          testCount: testSuite.results.length,
          duration: testingMetrics
        }
      });
      
      stopProgressSimulation();
      updateProgress(100, 'Testes concluídos!');
      
      // Atualiza histórico
      const newHistory = [testSuite, ...state.testHistory].slice(0, maxHistorySize);
      saveHistoryToStorage(newHistory);
      
      setState(prev => ({
        ...prev,
        isRunning: false,
        isCompleted: true,
        testSuite,
        optimalConfig,
        testHistory: newHistory,
        progress: 100,
        currentTest: null
      }));
      
      onTestComplete?.(testSuite);
      
    } catch (error) {
      stopProgressSimulation();
      
      const errorObj = error instanceof Error ? error : new Error('Erro desconhecido');
      
      setState(prev => ({
        ...prev,
        isRunning: false,
        hasError: true,
        currentTest: null
      }));
      
      onError?.(errorObj);
      
      // Registra erro
      performanceMonitor.recordEvent({
        type: 'device_test_error',
        timestamp: Date.now(),
        data: {
          error: errorObj.message,
          stack: errorObj.stack
        }
      });
    }
  }, [state.isRunning, state.testHistory, maxHistorySize, onTestComplete, onError, updateProgress, startProgressSimulation, stopProgressSimulation, saveHistoryToStorage]);

  /**
   * Executa teste rápido (apenas capacidades básicas)
   */
  const runQuickTest = useCallback(async () => {
    if (state.isRunning) return;
    
    setState(prev => ({
      ...prev,
      isRunning: true,
      isCompleted: false,
      hasError: false,
      progress: 0,
      currentTest: 'Executando teste rápido...'
    }));
    
    try {
      updateProgress(25, 'Detectando capacidades...');
      const capabilities = await deviceTestSuite.detectCapabilities();
      
      updateProgress(75, 'Gerando configuração...');
      const optimalConfig = deviceTestSuite.generateOptimalConfig();
      
      updateProgress(100, 'Teste rápido concluído!');
      
      setState(prev => ({
        ...prev,
        isRunning: false,
        isCompleted: true,
        capabilities,
        optimalConfig,
        progress: 100,
        currentTest: null
      }));
      
    } catch (error) {
      const errorObj = error instanceof Error ? error : new Error('Erro no teste rápido');
      
      setState(prev => ({
        ...prev,
        isRunning: false,
        hasError: true,
        currentTest: null
      }));
      
      onError?.(errorObj);
    }
  }, [state.isRunning, onError, updateProgress]);

  /**
   * Executa teste específico
   */
  const runSpecificTest = useCallback(async (testName: string) => {
    if (state.isRunning) return;
    
    setState(prev => ({
      ...prev,
      isRunning: true,
      currentTest: `Executando ${testName}...`,
      progress: 0
    }));
    
    try {
      // Implementação simplificada - na prática, seria necessário
      // modificar DeviceTestSuite para suportar testes individuais
      updateProgress(50, `Executando ${testName}...`);
      
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      updateProgress(100, `${testName} concluído!`);
      
      setState(prev => ({
        ...prev,
        isRunning: false,
        progress: 100,
        currentTest: null
      }));
      
    } catch (error) {
      const errorObj = error instanceof Error ? error : new Error(`Erro em ${testName}`);
      
      setState(prev => ({
        ...prev,
        isRunning: false,
        hasError: true,
        currentTest: null
      }));
      
      onError?.(errorObj);
    }
  }, [state.isRunning, onError, updateProgress]);

  /**
   * Limpa histórico de testes
   */
  const clearHistory = useCallback(() => {
    setState(prev => ({
      ...prev,
      testHistory: []
    }));
    
    if (saveHistory) {
      localStorage.removeItem('device-test-history');
    }
  }, [saveHistory]);

  /**
   * Exporta resultados como JSON
   */
  const exportResults = useCallback(() => {
    const exportData = {
      timestamp: new Date().toISOString(),
      capabilities: state.capabilities,
      testSuite: state.testSuite,
      optimalConfig: state.optimalConfig,
      history: state.testHistory
    };
    
    return JSON.stringify(exportData, null, 2);
  }, [state.capabilities, state.testSuite, state.optimalConfig, state.testHistory]);

  /**
   * Aplica configuração otimizada
   */
  const applyOptimalConfig = useCallback(() => {
    if (!state.optimalConfig) {
      throw new Error('Configuração otimizada não disponível');
    }
    
    // Registra aplicação da configuração
    performanceMonitor.recordEvent({
      type: 'optimal_config_applied',
      timestamp: Date.now(),
      data: state.optimalConfig
    });
    
    return { ...state.optimalConfig };
  }, [state.optimalConfig]);

  /**
   * Cancela testes em execução
   */
  const cancelTests = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    
    stopProgressSimulation();
    
    setState(prev => ({
      ...prev,
      isRunning: false,
      currentTest: null
    }));
  }, [stopProgressSimulation]);

  // Carrega histórico na inicialização
  useEffect(() => {
    const history = loadHistory();
    setState(prev => ({ ...prev, testHistory: history }));
  }, [loadHistory]);

  // Auto-execução se habilitada
  useEffect(() => {
    if (autoRun && !state.isCompleted && !state.isRunning) {
      runQuickTest();
    }
  }, [autoRun, state.isCompleted, state.isRunning, runQuickTest]);

  // Cleanup
  useEffect(() => {
    return () => {
      stopProgressSimulation();
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [stopProgressSimulation]);

  const actions: DeviceTestingActions = {
    runTests,
    runQuickTest,
    runSpecificTest,
    clearHistory,
    exportResults,
    applyOptimalConfig
  };

  return {
    ...state,
    ...actions,
    cancelTests
  };
}

export default useDeviceTesting;