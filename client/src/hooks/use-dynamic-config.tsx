/**
 * Hook para Configuração Dinâmica
 * Integra o sistema de configuração dinâmica com componentes React
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { 
  dynamicConfigManager, 
  AudioConfig, 
  EnvironmentConditions, 
  UserFeedback, 
  ConfigProfile 
} from '../lib/dynamic-config-manager';

export interface DynamicConfigState {
  // Configuração atual
  currentConfig: AudioConfig;
  
  // Estado do sistema
  isAdaptationEnabled: boolean;
  isMonitoring: boolean;
  
  // Condições ambientais
  environmentConditions: EnvironmentConditions | null;
  
  // Perfis disponíveis
  availableProfiles: ConfigProfile[];
  
  // Histórico e estatísticas
  configHistory: any[];
  feedbackSummary: any;
  adaptationReport: any;
  
  // Status
  lastUpdate: number;
  confidence: number;
}

export interface DynamicConfigActions {
  // Controle de adaptação
  enableAdaptation: () => void;
  disableAdaptation: () => void;
  
  // Configuração manual
  setConfig: (config: Partial<AudioConfig>) => void;
  applyProfile: (profileName: string) => boolean;
  resetToBase: () => void;
  
  // Feedback do usuário
  recordFeedback: (feedback: Partial<UserFeedback>) => void;
  reportFalsePositive: () => void;
  reportFalseNegative: () => void;
  reportMissedDetection: () => void;
  reportPrematureStop: () => void;
  rateSatisfaction: (rating: number) => void;
  
  // Relatórios
  generateReport: () => any;
  exportConfig: () => string;
  importConfig: (configJson: string) => boolean;
}

export interface UseDynamicConfigOptions {
  autoStart?: boolean;
  enableLearning?: boolean;
  feedbackThreshold?: number;
  onConfigChange?: (config: AudioConfig) => void;
  onAdaptation?: (reason: string, changes: any) => void;
  onError?: (error: Error) => void;
}

export function useDynamicConfig(options: UseDynamicConfigOptions = {}) {
  const {
    autoStart = true,
    enableLearning = true,
    feedbackThreshold = 3,
    onConfigChange,
    onAdaptation,
    onError
  } = options;

  const [state, setState] = useState<DynamicConfigState>({
    currentConfig: dynamicConfigManager.getCurrentConfig(),
    isAdaptationEnabled: true,
    isMonitoring: false,
    environmentConditions: null,
    availableProfiles: [],
    configHistory: [],
    feedbackSummary: {},
    adaptationReport: {},
    lastUpdate: Date.now(),
    confidence: 0.8
  });

  const configObserverRef = useRef<((config: AudioConfig) => void) | null>(null);
  const feedbackCounterRef = useRef({
    falsePositives: 0,
    falseNegatives: 0,
    missedDetections: 0,
    prematureStops: 0
  });

  /**
   * Observador de mudanças de configuração
   */
  const handleConfigChange = useCallback((config: AudioConfig) => {
    setState(prev => ({
      ...prev,
      currentConfig: config,
      lastUpdate: Date.now(),
      confidence: config.confidence
    }));
    
    onConfigChange?.(config);
    
    // Detecta adaptações automáticas
    if (config.profile !== state.currentConfig.profile) {
      onAdaptation?.('profile_change', {
        from: state.currentConfig.profile,
        to: config.profile
      });
    }
  }, [onConfigChange, onAdaptation, state.currentConfig.profile]);

  /**
   * Atualiza estado do sistema
   */
  const updateSystemState = useCallback(() => {
    try {
      const profiles = dynamicConfigManager.getAvailableProfiles();
      const history = dynamicConfigManager.getEnvironmentHistory().slice(-10);
      const feedback = dynamicConfigManager.getFeedbackHistory().slice(-5);
      const report = dynamicConfigManager.generateAdaptationReport();
      
      setState(prev => ({
        ...prev,
        availableProfiles: profiles,
        configHistory: history,
        feedbackSummary: report.feedbackSummary,
        adaptationReport: report,
        environmentConditions: history[history.length - 1] || null
      }));
      
    } catch (error) {
      onError?.(error instanceof Error ? error : new Error('Erro ao atualizar estado'));
    }
  }, [onError]);

  /**
   * Habilita adaptação automática
   */
  const enableAdaptation = useCallback(() => {
    dynamicConfigManager.setAdaptationEnabled(true);
    setState(prev => ({ ...prev, isAdaptationEnabled: true }));
  }, []);

  /**
   * Desabilita adaptação automática
   */
  const disableAdaptation = useCallback(() => {
    dynamicConfigManager.setAdaptationEnabled(false);
    setState(prev => ({ ...prev, isAdaptationEnabled: false }));
  }, []);

  /**
   * Define configuração manualmente
   */
  const setConfig = useCallback((config: Partial<AudioConfig>) => {
    try {
      dynamicConfigManager.setConfiguration(config);
    } catch (error) {
      onError?.(error instanceof Error ? error : new Error('Erro ao definir configuração'));
    }
  }, [onError]);

  /**
   * Aplica perfil específico
   */
  const applyProfile = useCallback((profileName: string): boolean => {
    try {
      const success = dynamicConfigManager.applyProfileByName(profileName);
      if (success) {
        updateSystemState();
      }
      return success;
    } catch (error) {
      onError?.(error instanceof Error ? error : new Error('Erro ao aplicar perfil'));
      return false;
    }
  }, [onError, updateSystemState]);

  /**
   * Reseta para configuração base
   */
  const resetToBase = useCallback(() => {
    try {
      dynamicConfigManager.resetToBase();
      updateSystemState();
    } catch (error) {
      onError?.(error instanceof Error ? error : new Error('Erro ao resetar configuração'));
    }
  }, [onError, updateSystemState]);

  /**
   * Registra feedback do usuário
   */
  const recordFeedback = useCallback((feedback: Partial<UserFeedback>) => {
    try {
      dynamicConfigManager.recordUserFeedback(feedback);
      updateSystemState();
    } catch (error) {
      onError?.(error instanceof Error ? error : new Error('Erro ao registrar feedback'));
    }
  }, [onError, updateSystemState]);

  /**
   * Reporta falso positivo
   */
  const reportFalsePositive = useCallback(() => {
    feedbackCounterRef.current.falsePositives++;
    
    if (feedbackCounterRef.current.falsePositives >= feedbackThreshold) {
      recordFeedback({
        falsePositives: feedbackCounterRef.current.falsePositives,
        userSatisfaction: 0.3
      });
      feedbackCounterRef.current.falsePositives = 0;
    }
  }, [feedbackThreshold, recordFeedback]);

  /**
   * Reporta falso negativo
   */
  const reportFalseNegative = useCallback(() => {
    feedbackCounterRef.current.falseNegatives++;
    
    if (feedbackCounterRef.current.falseNegatives >= feedbackThreshold) {
      recordFeedback({
        falseNegatives: feedbackCounterRef.current.falseNegatives,
        userSatisfaction: 0.4
      });
      feedbackCounterRef.current.falseNegatives = 0;
    }
  }, [feedbackThreshold, recordFeedback]);

  /**
   * Reporta detecção perdida
   */
  const reportMissedDetection = useCallback(() => {
    feedbackCounterRef.current.missedDetections++;
    
    if (feedbackCounterRef.current.missedDetections >= feedbackThreshold) {
      recordFeedback({
        missedDetections: feedbackCounterRef.current.missedDetections,
        userSatisfaction: 0.2
      });
      feedbackCounterRef.current.missedDetections = 0;
    }
  }, [feedbackThreshold, recordFeedback]);

  /**
   * Reporta parada prematura
   */
  const reportPrematureStop = useCallback(() => {
    feedbackCounterRef.current.prematureStops++;
    
    if (feedbackCounterRef.current.prematureStops >= feedbackThreshold) {
      recordFeedback({
        prematureStops: feedbackCounterRef.current.prematureStops,
        userSatisfaction: 0.3
      });
      feedbackCounterRef.current.prematureStops = 0;
    }
  }, [feedbackThreshold, recordFeedback]);

  /**
   * Avalia satisfação do usuário
   */
  const rateSatisfaction = useCallback((rating: number) => {
    const normalizedRating = Math.max(0, Math.min(1, rating / 5)); // Converte 1-5 para 0-1
    
    recordFeedback({
      userSatisfaction: normalizedRating
    });
  }, [recordFeedback]);

  /**
   * Gera relatório completo
   */
  const generateReport = useCallback(() => {
    try {
      return dynamicConfigManager.generateAdaptationReport();
    } catch (error) {
      onError?.(error instanceof Error ? error : new Error('Erro ao gerar relatório'));
      return null;
    }
  }, [onError]);

  /**
   * Exporta configuração atual
   */
  const exportConfig = useCallback(() => {
    try {
      const exportData = {
        config: state.currentConfig,
        profiles: state.availableProfiles,
        history: state.configHistory,
        feedback: state.feedbackSummary,
        timestamp: new Date().toISOString()
      };
      
      return JSON.stringify(exportData, null, 2);
    } catch (error) {
      onError?.(error instanceof Error ? error : new Error('Erro ao exportar configuração'));
      return '';
    }
  }, [state, onError]);

  /**
   * Importa configuração
   */
  const importConfig = useCallback((configJson: string): boolean => {
    try {
      const importData = JSON.parse(configJson);
      
      if (importData.config) {
        setConfig(importData.config);
        return true;
      }
      
      return false;
    } catch (error) {
      onError?.(error instanceof Error ? error : new Error('Erro ao importar configuração'));
      return false;
    }
  }, [setConfig, onError]);

  /**
   * Inicia monitoramento automático
   */
  const startMonitoring = useCallback(() => {
    setState(prev => ({ ...prev, isMonitoring: true }));
    
    // Atualiza estado periodicamente
    const interval = setInterval(updateSystemState, 5000);
    
    return () => clearInterval(interval);
  }, [updateSystemState]);

  // Configuração inicial
  useEffect(() => {
    // Registra observador de configuração
    configObserverRef.current = handleConfigChange;
    dynamicConfigManager.addConfigObserver(handleConfigChange);
    
    // Carrega estado inicial
    updateSystemState();
    
    // Inicia monitoramento se habilitado
    let cleanup: (() => void) | undefined;
    if (autoStart) {
      cleanup = startMonitoring();
    }
    
    return () => {
      // Remove observador
      if (configObserverRef.current) {
        dynamicConfigManager.removeConfigObserver(configObserverRef.current);
      }
      
      // Cleanup do monitoramento
      cleanup?.();
    };
  }, [autoStart, handleConfigChange, updateSystemState, startMonitoring]);

  // Habilita aprendizado se configurado
  useEffect(() => {
    if (enableLearning) {
      enableAdaptation();
    } else {
      disableAdaptation();
    }
  }, [enableLearning, enableAdaptation, disableAdaptation]);

  const actions: DynamicConfigActions = {
    enableAdaptation,
    disableAdaptation,
    setConfig,
    applyProfile,
    resetToBase,
    recordFeedback,
    reportFalsePositive,
    reportFalseNegative,
    reportMissedDetection,
    reportPrematureStop,
    rateSatisfaction,
    generateReport,
    exportConfig,
    importConfig
  };

  return {
    ...state,
    ...actions,
    
    // Métodos de conveniência
    isHighConfidence: state.confidence > 0.8,
    isLowConfidence: state.confidence < 0.5,
    hasRecentAdaptations: state.configHistory.length > 0,
    needsAttention: state.confidence < 0.6 || 
                   (state.feedbackSummary.avgSatisfaction && state.feedbackSummary.avgSatisfaction < 0.6),
    
    // Estatísticas úteis
    stats: {
      totalAdaptations: state.configHistory.length,
      currentProfile: state.currentConfig.profile,
      lastAdaptation: state.lastUpdate,
      avgSatisfaction: state.feedbackSummary.avgSatisfaction || 0,
      totalFeedback: (state.feedbackSummary.totalFalsePositives || 0) + 
                    (state.feedbackSummary.totalFalseNegatives || 0)
    }
  };
}

export default useDynamicConfig;