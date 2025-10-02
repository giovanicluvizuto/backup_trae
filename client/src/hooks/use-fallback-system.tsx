/**
 * Hook para Sistema de Fallbacks
 * Integra o sistema de fallbacks robustos com componentes React
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { 
  fallbackSystem, 
  FallbackResult, 
  FallbackContext, 
  FallbackStrategy,
  FallbackImplementation 
} from '../lib/fallback-system';
import { performanceMonitor } from '../lib/performance-monitor';

export interface FallbackSystemState {
  currentStrategy: FallbackResult | null;
  availableStrategies: FallbackStrategy[];
  isInitialized: boolean;
  isActive: boolean;
  lastError: Error | null;
  degradationLevel: number;
  fallbackHistory: FallbackResult[];
  strategyTests: { [key: string]: boolean };
}

export interface FallbackSystemActions {
  initializeFallback: (context: FallbackContext) => Promise<boolean>;
  activateStrategy: (strategyId: string) => Promise<boolean>;
  testAllStrategies: () => Promise<void>;
  resetFallback: () => void;
  handleError: (error: Error, failedStrategy?: string) => Promise<boolean>;
  getCurrentImplementation: () => FallbackImplementation | null;
  generateReport: () => any;
}

export interface UseFallbackSystemOptions {
  autoInitialize?: boolean;
  enableMonitoring?: boolean;
  maxRetries?: number;
  retryDelay?: number;
  onStrategyChange?: (result: FallbackResult) => void;
  onError?: (error: Error) => void;
}

export interface UseFallbackSystemReturn {
  state: FallbackSystemState;
  actions: FallbackSystemActions;
}

export function useFallbackSystem(options: UseFallbackSystemOptions = {}): UseFallbackSystemReturn {
  const {
    autoInitialize = true,
    enableMonitoring = true,
    maxRetries = 3,
    retryDelay = 1000,
    onStrategyChange,
    onError
  } = options;

  // Estado
  const [state, setState] = useState<FallbackSystemState>({
    currentStrategy: null,
    availableStrategies: [],
    isInitialized: false,
    isActive: false,
    lastError: null,
    degradationLevel: 0,
    fallbackHistory: [],
    strategyTests: {}
  });

  // Refs para evitar re-renders desnecessários
  const retryCountRef = useRef(0);
  const isInitializingRef = useRef(false);

  /**
   * Inicializa o sistema de fallback
   */
  const initializeFallback = useCallback(async (context: FallbackContext): Promise<boolean> => {
    if (isInitializingRef.current) {
      return false;
    }

    isInitializingRef.current = true;
    
    try {
      setState(prev => ({ 
        ...prev, 
        isInitialized: false, 
        lastError: null 
      }));

      // Seleciona estratégia de fallback
      const result = await fallbackSystem.selectFallbackStrategy(context);
      
      if (!result) {
        throw new Error('Nenhuma estratégia de fallback disponível');
      }

      // Configura a implementação
      await result.implementation.setup();

      setState(prev => ({
        ...prev,
        currentStrategy: result,
        isInitialized: true,
        isActive: true,
        degradationLevel: result.degradationLevel,
        fallbackHistory: fallbackSystem.getFallbackHistory(),
        lastError: null
      }));

      // Registra métricas
      if (enableMonitoring) {
        performanceMonitor.recordEvent({
          type: 'fallback_initialized',
          timestamp: Date.now(),
          data: {
            strategyId: result.strategy.id,
            degradationLevel: result.degradationLevel,
            reason: result.reason
          }
        });
      }

      // Notifica mudança de estratégia
      if (onStrategyChange) {
        onStrategyChange(result);
      }

      retryCountRef.current = 0;
      return true;

    } catch (error) {
      const err = error as Error;
      setState(prev => ({ 
        ...prev, 
        lastError: err, 
        isInitialized: false,
        isActive: false 
      }));

      if (onError) {
        onError(err);
      }

      return false;
    } finally {
      isInitializingRef.current = false;
    }
  }, [enableMonitoring, onStrategyChange, onError]);

  /**
   * Ativa estratégia específica
   */
  const activateStrategy = useCallback(async (strategyId: string): Promise<boolean> => {
    try {
      const strategies = fallbackSystem.getAvailableStrategies();
      const strategy = strategies.find(s => s.id === strategyId);
      
      if (!strategy) {
        throw new Error(`Estratégia ${strategyId} não encontrada`);
      }

      // Limpa estratégia atual
      if (state.currentStrategy) {
        await state.currentStrategy.implementation.cleanup();
      }

      // Inicializa nova estratégia
      const implementation = await strategy.implementation();
      await implementation.setup();

      const result: FallbackResult = {
        strategy,
        implementation,
        reason: `Ativação manual de ${strategy.name}`,
        degradationLevel: fallbackSystem['calculateDegradationLevel'](strategy)
      };

      setState(prev => ({
        ...prev,
        currentStrategy: result,
        isActive: true,
        degradationLevel: result.degradationLevel,
        lastError: null
      }));

      if (onStrategyChange) {
        onStrategyChange(result);
      }

      return true;

    } catch (error) {
      const err = error as Error;
      setState(prev => ({ ...prev, lastError: err }));
      
      if (onError) {
        onError(err);
      }
      
      return false;
    }
  }, [state.currentStrategy, onStrategyChange, onError]);

  /**
   * Testa todas as estratégias
   */
  const testAllStrategies = useCallback(async (): Promise<void> => {
    try {
      const tests = await fallbackSystem.testStrategies();
      const strategies = fallbackSystem.getAvailableStrategies();
      
      setState(prev => ({
        ...prev,
        strategyTests: tests,
        availableStrategies: strategies
      }));

      if (enableMonitoring) {
        performanceMonitor.recordEvent({
          type: 'strategies_tested',
          timestamp: Date.now(),
          data: {
            results: tests,
            availableCount: Object.values(tests).filter(Boolean).length,
            totalCount: Object.keys(tests).length
          }
        });
      }

    } catch (error) {
      const err = error as Error;
      setState(prev => ({ ...prev, lastError: err }));
      
      if (onError) {
        onError(err);
      }
    }
  }, [enableMonitoring, onError]);

  /**
   * Reseta o sistema de fallback
   */
  const resetFallback = useCallback(async (): Promise<void> => {
    try {
      // Limpa estratégia atual
      if (state.currentStrategy) {
        await state.currentStrategy.implementation.cleanup();
      }

      setState({
        currentStrategy: null,
        availableStrategies: [],
        isInitialized: false,
        isActive: false,
        lastError: null,
        degradationLevel: 0,
        fallbackHistory: [],
        strategyTests: {}
      });

      retryCountRef.current = 0;

    } catch (error) {
      console.warn('Erro ao resetar fallback:', error);
    }
  }, [state.currentStrategy]);

  /**
   * Manipula erros com retry automático
   */
  const handleError = useCallback(async (error: Error, failedStrategy?: string): Promise<boolean> => {
    if (retryCountRef.current >= maxRetries) {
      setState(prev => ({ ...prev, lastError: error }));
      
      if (onError) {
        onError(error);
      }
      
      return false;
    }

    retryCountRef.current++;

    // Aguarda antes de tentar novamente
    await new Promise(resolve => setTimeout(resolve, retryDelay * retryCountRef.current));

    // Tenta inicializar fallback
    const context: FallbackContext = {
      error,
      failedStrategy: failedStrategy || 'unknown',
      deviceCapabilities: {},
      userPreferences: {},
      environmentConditions: {}
    };

    return await initializeFallback(context);
  }, [maxRetries, retryDelay, initializeFallback, onError]);

  /**
   * Obtém implementação atual
   */
  const getCurrentImplementation = useCallback((): FallbackImplementation | null => {
    return state.currentStrategy?.implementation || null;
  }, [state.currentStrategy]);

  /**
   * Gera relatório do sistema
   */
  const generateReport = useCallback(() => {
    return {
      ...fallbackSystem.generateReport(),
      hookState: {
        isInitialized: state.isInitialized,
        isActive: state.isActive,
        degradationLevel: state.degradationLevel,
        retryCount: retryCountRef.current,
        lastError: state.lastError?.message
      }
    };
  }, [state]);

  // Efeitos

  /**
   * Inicialização automática
   */
  useEffect(() => {
    if (autoInitialize && !state.isInitialized && !isInitializingRef.current) {
      testAllStrategies();
    }
  }, [autoInitialize, state.isInitialized, testAllStrategies]);

  /**
   * Observador de mudanças de estratégia
   */
  useEffect(() => {
    const observer = (result: FallbackResult) => {
      setState(prev => ({
        ...prev,
        currentStrategy: result,
        degradationLevel: result.degradationLevel,
        fallbackHistory: fallbackSystem.getFallbackHistory()
      }));
    };

    fallbackSystem.addObserver(observer);

    return () => {
      fallbackSystem.removeObserver(observer);
    };
  }, []);

  /**
   * Limpeza na desmontagem
   */
  useEffect(() => {
    return () => {
      if (state.currentStrategy) {
        state.currentStrategy.implementation.cleanup().catch(console.warn);
      }
    };
  }, []);

  /**
   * Monitoramento de performance
   */
  useEffect(() => {
    if (enableMonitoring && state.isActive) {
      const interval = setInterval(() => {
        performanceMonitor.recordEvent({
          type: 'fallback_status',
          timestamp: Date.now(),
          data: {
            strategyId: state.currentStrategy?.strategy.id,
            degradationLevel: state.degradationLevel,
            isActive: state.isActive,
            retryCount: retryCountRef.current
          }
        });
      }, 30000); // A cada 30 segundos

      return () => clearInterval(interval);
    }
  }, [enableMonitoring, state.isActive, state.currentStrategy, state.degradationLevel]);

  // Ações
  const actions: FallbackSystemActions = {
    initializeFallback,
    activateStrategy,
    testAllStrategies,
    resetFallback,
    handleError,
    getCurrentImplementation,
    generateReport
  };

  return {
    state,
    actions
  };
}

// Hook simplificado para casos básicos
export function useSimpleFallback() {
  const { state, actions } = useFallbackSystem({
    autoInitialize: true,
    enableMonitoring: true
  });

  return {
    isReady: state.isInitialized && state.isActive,
    currentStrategy: state.currentStrategy?.strategy.name || 'Nenhuma',
    degradationLevel: state.degradationLevel,
    hasError: !!state.lastError,
    error: state.lastError,
    handleError: actions.handleError,
    reset: actions.resetFallback
  };
}