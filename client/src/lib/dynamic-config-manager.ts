/**
 * Dynamic Configuration Manager - Sistema de Configuração Dinâmica
 * Ajusta configurações de sensibilidade em tempo real baseado em:
 * - Condições do ambiente (ruído, qualidade do áudio)
 * - Performance do sistema (latência, CPU, memória)
 * - Feedback do usuário (falsos positivos/negativos)
 * - Características do dispositivo
 */

import { performanceMonitor } from './performance-monitor';
import { deviceTestSuite } from './device-test-suite';

export interface AudioConfig {
  // Configurações do AnalyserNode
  fftSize: number;
  minDecibels: number;
  maxDecibels: number;
  smoothingTimeConstant: number;
  
  // Thresholds de detecção
  silenceThreshold: number;
  volumeThreshold: number;
  vadThreshold: number;
  
  // Configurações de tempo
  silenceTimeout: number;
  speechTimeout: number;
  
  // Configurações de qualidade
  sampleRate: number;
  channelCount: number;
  
  // Metadados
  profile: string;
  confidence: number;
  lastUpdated: number;
}

export interface EnvironmentConditions {
  // Níveis de ruído
  backgroundNoise: number;
  peakNoise: number;
  noiseVariance: number;
  
  // Qualidade do áudio
  signalToNoise: number;
  clarity: number;
  stability: number;
  
  // Condições de rede
  latency: number;
  bandwidth: number;
  stability_network: number;
  
  // Performance do sistema
  cpuUsage: number;
  memoryUsage: number;
  batteryLevel: number;
}

export interface UserFeedback {
  falsePositives: number;
  falseNegatives: number;
  missedDetections: number;
  prematureStops: number;
  userSatisfaction: number;
  timestamp: number;
}

export interface ConfigProfile {
  name: string;
  description: string;
  config: AudioConfig;
  conditions: Partial<EnvironmentConditions>;
  priority: number;
  deviceTypes: string[];
}

export class DynamicConfigManager {
  private currentConfig: AudioConfig;
  private baseConfig: AudioConfig;
  private profiles: Map<string, ConfigProfile> = new Map();
  private environmentHistory: EnvironmentConditions[] = [];
  private feedbackHistory: UserFeedback[] = [];
  private adaptationEnabled = true;
  private learningRate = 0.1;
  private stabilityThreshold = 0.8;
  private maxHistorySize = 100;
  
  // Observadores para mudanças de configuração
  private observers: ((config: AudioConfig) => void)[] = [];
  
  // Timers para monitoramento contínuo
  private monitoringInterval: NodeJS.Timeout | null = null;
  private adaptationInterval: NodeJS.Timeout | null = null;

  constructor(initialConfig?: Partial<AudioConfig>) {
    this.baseConfig = this.createDefaultConfig();
    this.currentConfig = { ...this.baseConfig, ...initialConfig };
    
    this.initializeProfiles();
    this.startMonitoring();
  }

  /**
   * Cria configuração padrão baseada no dispositivo
   */
  private createDefaultConfig(): AudioConfig {
    const capabilities = deviceTestSuite.getCapabilities();
    
    if (capabilities?.isAndroid) {
      return {
        fftSize: 2048,
        minDecibels: -100,
        maxDecibels: 0,
        smoothingTimeConstant: 0,
        silenceThreshold: 5,
        volumeThreshold: 0.005,
        vadThreshold: 0.3,
        silenceTimeout: 1500,
        speechTimeout: 5000,
        sampleRate: 16000,
        channelCount: 1,
        profile: 'android-optimized',
        confidence: 0.8,
        lastUpdated: Date.now()
      };
    }
    
    if (capabilities?.isIOS) {
      return {
        fftSize: 1024,
        minDecibels: -90,
        maxDecibels: -10,
        smoothingTimeConstant: 0.3,
        silenceThreshold: 10,
        volumeThreshold: 0.01,
        vadThreshold: 0.5,
        silenceTimeout: 2000,
        speechTimeout: 6000,
        sampleRate: 16000,
        channelCount: 1,
        profile: 'ios-optimized',
        confidence: 0.7,
        lastUpdated: Date.now()
      };
    }
    
    // Desktop padrão
    return {
      fftSize: 1024,
      minDecibels: -80,
      maxDecibels: -20,
      smoothingTimeConstant: 0.8,
      silenceThreshold: 15,
      volumeThreshold: 0.02,
      vadThreshold: 0.5,
      silenceTimeout: 2500,
      speechTimeout: 8000,
      sampleRate: 44100,
      channelCount: 1,
      profile: 'desktop-standard',
      confidence: 0.9,
      lastUpdated: Date.now()
    };
  }

  /**
   * Inicializa perfis de configuração predefinidos
   */
  private initializeProfiles(): void {
    const profiles: ConfigProfile[] = [
      {
        name: 'ultra-sensitive',
        description: 'Máxima sensibilidade para ambientes silenciosos',
        config: {
          ...this.baseConfig,
          minDecibels: -100,
          silenceThreshold: 3,
          volumeThreshold: 0.001,
          vadThreshold: 0.2,
          smoothingTimeConstant: 0
        },
        conditions: {
          backgroundNoise: 0.1,
          signalToNoise: 0.8
        },
        priority: 1,
        deviceTypes: ['android', 'mobile']
      },
      {
        name: 'noise-resistant',
        description: 'Resistente a ruído para ambientes barulhentos',
        config: {
          ...this.baseConfig,
          minDecibels: -60,
          silenceThreshold: 25,
          volumeThreshold: 0.05,
          vadThreshold: 0.7,
          smoothingTimeConstant: 0.9
        },
        conditions: {
          backgroundNoise: 0.7,
          signalToNoise: 0.3
        },
        priority: 2,
        deviceTypes: ['all']
      },
      {
        name: 'balanced',
        description: 'Configuração equilibrada para uso geral',
        config: {
          ...this.baseConfig,
          minDecibels: -80,
          silenceThreshold: 15,
          volumeThreshold: 0.02,
          vadThreshold: 0.5,
          smoothingTimeConstant: 0.5
        },
        conditions: {
          backgroundNoise: 0.4,
          signalToNoise: 0.6
        },
        priority: 3,
        deviceTypes: ['all']
      },
      {
        name: 'low-power',
        description: 'Otimizado para economia de bateria',
        config: {
          ...this.baseConfig,
          fftSize: 512,
          minDecibels: -70,
          silenceThreshold: 20,
          volumeThreshold: 0.03,
          vadThreshold: 0.6,
          smoothingTimeConstant: 0.8
        },
        conditions: {
          batteryLevel: 0.2,
          cpuUsage: 0.8
        },
        priority: 4,
        deviceTypes: ['mobile']
      },
      {
        name: 'high-performance',
        description: 'Máxima qualidade para dispositivos potentes',
        config: {
          ...this.baseConfig,
          fftSize: 4096,
          minDecibels: -90,
          silenceThreshold: 10,
          volumeThreshold: 0.01,
          vadThreshold: 0.4,
          smoothingTimeConstant: 0.3,
          sampleRate: 48000
        },
        conditions: {
          cpuUsage: 0.3,
          memoryUsage: 0.5
        },
        priority: 5,
        deviceTypes: ['desktop']
      }
    ];
    
    profiles.forEach(profile => {
      this.profiles.set(profile.name, profile);
    });
  }

  /**
   * Inicia monitoramento contínuo das condições
   */
  private startMonitoring(): void {
    // Monitora condições ambientais a cada 2 segundos
    this.monitoringInterval = setInterval(() => {
      this.updateEnvironmentConditions();
    }, 2000);
    
    // Adapta configuração a cada 10 segundos
    this.adaptationInterval = setInterval(() => {
      if (this.adaptationEnabled) {
        this.adaptConfiguration();
      }
    }, 10000);
  }

  /**
   * Para monitoramento
   */
  stopMonitoring(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
    
    if (this.adaptationInterval) {
      clearInterval(this.adaptationInterval);
      this.adaptationInterval = null;
    }
  }

  /**
   * Atualiza condições do ambiente
   */
  private async updateEnvironmentConditions(): Promise<void> {
    try {
      const metrics = performanceMonitor.getMetrics();
      
      const conditions: EnvironmentConditions = {
        backgroundNoise: this.estimateBackgroundNoise(),
        peakNoise: this.estimatePeakNoise(),
        noiseVariance: this.calculateNoiseVariance(),
        signalToNoise: this.calculateSignalToNoise(),
        clarity: metrics.audio.clarity || 0.5,
        stability: metrics.audio.stability || 0.5,
        latency: metrics.latency.detection || 0,
        bandwidth: this.estimateBandwidth(),
        stability_network: 0.8, // Placeholder
        cpuUsage: metrics.system.cpuUsage || 0,
        memoryUsage: metrics.system.memoryUsage || 0,
        batteryLevel: await this.getBatteryLevel()
      };
      
      this.environmentHistory.push(conditions);
      
      // Mantém histórico limitado
      if (this.environmentHistory.length > this.maxHistorySize) {
        this.environmentHistory.shift();
      }
      
    } catch (error) {
      console.warn('Erro ao atualizar condições do ambiente:', error);
    }
  }

  /**
   * Adapta configuração baseada nas condições atuais
   */
  private adaptConfiguration(): void {
    if (this.environmentHistory.length < 5) return; // Precisa de histórico mínimo
    
    const currentConditions = this.getAverageConditions();
    const bestProfile = this.selectBestProfile(currentConditions);
    
    if (bestProfile && bestProfile.name !== this.currentConfig.profile) {
      this.applyProfile(bestProfile);
    } else {
      // Ajuste fino baseado em feedback
      this.fineTuneConfiguration(currentConditions);
    }
  }

  /**
   * Calcula condições médias recentes
   */
  private getAverageConditions(): EnvironmentConditions {
    const recent = this.environmentHistory.slice(-10); // Últimas 10 medições
    
    const avg: EnvironmentConditions = {
      backgroundNoise: 0,
      peakNoise: 0,
      noiseVariance: 0,
      signalToNoise: 0,
      clarity: 0,
      stability: 0,
      latency: 0,
      bandwidth: 0,
      stability_network: 0,
      cpuUsage: 0,
      memoryUsage: 0,
      batteryLevel: 0
    };
    
    recent.forEach(conditions => {
      Object.keys(avg).forEach(key => {
        avg[key as keyof EnvironmentConditions] += conditions[key as keyof EnvironmentConditions];
      });
    });
    
    Object.keys(avg).forEach(key => {
      avg[key as keyof EnvironmentConditions] /= recent.length;
    });
    
    return avg;
  }

  /**
   * Seleciona melhor perfil baseado nas condições
   */
  private selectBestProfile(conditions: EnvironmentConditions): ConfigProfile | null {
    let bestProfile: ConfigProfile | null = null;
    let bestScore = -1;
    
    for (const profile of this.profiles.values()) {
      const score = this.calculateProfileScore(profile, conditions);
      
      if (score > bestScore) {
        bestScore = score;
        bestProfile = profile;
      }
    }
    
    return bestScore > this.stabilityThreshold ? bestProfile : null;
  }

  /**
   * Calcula score de adequação do perfil
   */
  private calculateProfileScore(profile: ConfigProfile, conditions: EnvironmentConditions): number {
    let score = 0;
    let factors = 0;
    
    // Verifica compatibilidade com dispositivo
    const capabilities = deviceTestSuite.getCapabilities();
    const deviceType = capabilities?.isAndroid ? 'android' : 
                      capabilities?.isMobile ? 'mobile' : 'desktop';
    
    if (!profile.deviceTypes.includes('all') && !profile.deviceTypes.includes(deviceType)) {
      return 0; // Incompatível
    }
    
    // Avalia condições específicas
    Object.entries(profile.conditions).forEach(([key, expectedValue]) => {
      if (expectedValue !== undefined) {
        const actualValue = conditions[key as keyof EnvironmentConditions];
        const difference = Math.abs(actualValue - expectedValue);
        const similarity = Math.max(0, 1 - difference);
        
        score += similarity;
        factors++;
      }
    });
    
    // Considera prioridade do perfil
    score += (1 / profile.priority) * 0.1;
    factors++;
    
    return factors > 0 ? score / factors : 0;
  }

  /**
   * Aplica perfil de configuração
   */
  private applyProfile(profile: ConfigProfile): void {
    const newConfig = {
      ...profile.config,
      profile: profile.name,
      confidence: 0.8,
      lastUpdated: Date.now()
    };
    
    this.updateConfiguration(newConfig);
    
    performanceMonitor.recordEvent({
      type: 'config_profile_applied',
      timestamp: Date.now(),
      data: {
        profileName: profile.name,
        previousProfile: this.currentConfig.profile,
        reason: 'environment_adaptation'
      }
    });
  }

  /**
   * Ajuste fino da configuração
   */
  private fineTuneConfiguration(conditions: EnvironmentConditions): void {
    const adjustments: Partial<AudioConfig> = {};
    
    // Ajusta baseado no ruído de fundo
    if (conditions.backgroundNoise > 0.6) {
      adjustments.silenceThreshold = Math.min(
        this.currentConfig.silenceThreshold * 1.2,
        30
      );
      adjustments.vadThreshold = Math.min(
        this.currentConfig.vadThreshold * 1.1,
        0.8
      );
    } else if (conditions.backgroundNoise < 0.2) {
      adjustments.silenceThreshold = Math.max(
        this.currentConfig.silenceThreshold * 0.9,
        3
      );
      adjustments.vadThreshold = Math.max(
        this.currentConfig.vadThreshold * 0.95,
        0.2
      );
    }
    
    // Ajusta baseado na performance
    if (conditions.cpuUsage > 0.8) {
      adjustments.fftSize = Math.max(this.currentConfig.fftSize / 2, 512);
      adjustments.smoothingTimeConstant = Math.min(
        this.currentConfig.smoothingTimeConstant * 1.2,
        0.9
      );
    }
    
    // Ajusta baseado na bateria (mobile)
    if (conditions.batteryLevel < 0.2) {
      adjustments.fftSize = Math.max(this.currentConfig.fftSize / 2, 512);
      adjustments.silenceTimeout = this.currentConfig.silenceTimeout * 1.5;
    }
    
    // Aplica ajustes se houver mudanças significativas
    if (Object.keys(adjustments).length > 0) {
      const newConfig = {
        ...this.currentConfig,
        ...adjustments,
        confidence: Math.max(this.currentConfig.confidence - 0.1, 0.5),
        lastUpdated: Date.now()
      };
      
      this.updateConfiguration(newConfig);
    }
  }

  /**
   * Atualiza configuração e notifica observadores
   */
  private updateConfiguration(newConfig: AudioConfig): void {
    const oldConfig = { ...this.currentConfig };
    this.currentConfig = newConfig;
    
    // Notifica observadores
    this.observers.forEach(observer => {
      try {
        observer(newConfig);
      } catch (error) {
        console.warn('Erro ao notificar observador de configuração:', error);
      }
    });
    
    performanceMonitor.recordEvent({
      type: 'config_updated',
      timestamp: Date.now(),
      data: {
        oldProfile: oldConfig.profile,
        newProfile: newConfig.profile,
        changes: this.getConfigChanges(oldConfig, newConfig)
      }
    });
  }

  /**
   * Calcula diferenças entre configurações
   */
  private getConfigChanges(oldConfig: AudioConfig, newConfig: AudioConfig): Record<string, any> {
    const changes: Record<string, any> = {};
    
    Object.keys(newConfig).forEach(key => {
      const typedKey = key as keyof AudioConfig;
      if (oldConfig[typedKey] !== newConfig[typedKey]) {
        changes[key] = {
          from: oldConfig[typedKey],
          to: newConfig[typedKey]
        };
      }
    });
    
    return changes;
  }

  /**
   * Registra feedback do usuário
   */
  recordUserFeedback(feedback: Partial<UserFeedback>): void {
    const fullFeedback: UserFeedback = {
      falsePositives: 0,
      falseNegatives: 0,
      missedDetections: 0,
      prematureStops: 0,
      userSatisfaction: 0.5,
      timestamp: Date.now(),
      ...feedback
    };
    
    this.feedbackHistory.push(fullFeedback);
    
    // Mantém histórico limitado
    if (this.feedbackHistory.length > this.maxHistorySize) {
      this.feedbackHistory.shift();
    }
    
    // Adapta baseado no feedback
    this.adaptBasedOnFeedback(fullFeedback);
  }

  /**
   * Adapta configuração baseada no feedback
   */
  private adaptBasedOnFeedback(feedback: UserFeedback): void {
    const adjustments: Partial<AudioConfig> = {};
    
    // Muitos falsos positivos - reduzir sensibilidade
    if (feedback.falsePositives > 3) {
      adjustments.silenceThreshold = Math.min(
        this.currentConfig.silenceThreshold * 1.3,
        30
      );
      adjustments.vadThreshold = Math.min(
        this.currentConfig.vadThreshold * 1.2,
        0.8
      );
    }
    
    // Muitos falsos negativos - aumentar sensibilidade
    if (feedback.falseNegatives > 3) {
      adjustments.silenceThreshold = Math.max(
        this.currentConfig.silenceThreshold * 0.8,
        3
      );
      adjustments.vadThreshold = Math.max(
        this.currentConfig.vadThreshold * 0.9,
        0.2
      );
    }
    
    // Paradas prematuras - ajustar timeouts
    if (feedback.prematureStops > 2) {
      adjustments.speechTimeout = this.currentConfig.speechTimeout * 1.5;
      adjustments.silenceTimeout = this.currentConfig.silenceTimeout * 1.2;
    }
    
    if (Object.keys(adjustments).length > 0) {
      const newConfig = {
        ...this.currentConfig,
        ...adjustments,
        confidence: Math.max(this.currentConfig.confidence - 0.05, 0.3),
        lastUpdated: Date.now()
      };
      
      this.updateConfiguration(newConfig);
    }
  }

  // Métodos de estimativa (implementações simplificadas)
  private estimateBackgroundNoise(): number {
    const metrics = performanceMonitor.getMetrics();
    return Math.min(metrics.audio.noiseLevel || 0.3, 1);
  }

  private estimatePeakNoise(): number {
    const metrics = performanceMonitor.getMetrics();
    return Math.min((metrics.audio.noiseLevel || 0.3) * 1.5, 1);
  }

  private calculateNoiseVariance(): number {
    if (this.environmentHistory.length < 5) return 0.1;
    
    const noises = this.environmentHistory.slice(-10).map(h => h.backgroundNoise);
    const avg = noises.reduce((a, b) => a + b, 0) / noises.length;
    const variance = noises.reduce((sum, noise) => sum + Math.pow(noise - avg, 2), 0) / noises.length;
    
    return Math.sqrt(variance);
  }

  private calculateSignalToNoise(): number {
    const metrics = performanceMonitor.getMetrics();
    const signal = metrics.audio.clarity || 0.5;
    const noise = metrics.audio.noiseLevel || 0.3;
    
    return noise > 0 ? Math.min(signal / noise, 1) : 1;
  }

  private estimateBandwidth(): number {
    const connection = (navigator as any).connection;
    if (connection && connection.downlink) {
      return Math.min(connection.downlink / 10, 1); // Normaliza para 0-1
    }
    return 0.5; // Valor padrão
  }

  private async getBatteryLevel(): Promise<number> {
    try {
      const battery = await (navigator as any).getBattery?.();
      return battery?.level || 1;
    } catch {
      return 1; // Assume bateria cheia se não conseguir detectar
    }
  }

  // Métodos públicos
  
  /**
   * Obtém configuração atual
   */
  getCurrentConfig(): AudioConfig {
    return { ...this.currentConfig };
  }

  /**
   * Define configuração manualmente
   */
  setConfiguration(config: Partial<AudioConfig>): void {
    const newConfig = {
      ...this.currentConfig,
      ...config,
      lastUpdated: Date.now()
    };
    
    this.updateConfiguration(newConfig);
  }

  /**
   * Reseta para configuração base
   */
  resetToBase(): void {
    this.updateConfiguration({
      ...this.baseConfig,
      lastUpdated: Date.now()
    });
  }

  /**
   * Habilita/desabilita adaptação automática
   */
  setAdaptationEnabled(enabled: boolean): void {
    this.adaptationEnabled = enabled;
    
    performanceMonitor.recordEvent({
      type: 'adaptation_toggled',
      timestamp: Date.now(),
      data: { enabled }
    });
  }

  /**
   * Adiciona observador para mudanças de configuração
   */
  addConfigObserver(observer: (config: AudioConfig) => void): void {
    this.observers.push(observer);
  }

  /**
   * Remove observador
   */
  removeConfigObserver(observer: (config: AudioConfig) => void): void {
    const index = this.observers.indexOf(observer);
    if (index > -1) {
      this.observers.splice(index, 1);
    }
  }

  /**
   * Obtém histórico de condições
   */
  getEnvironmentHistory(): EnvironmentConditions[] {
    return [...this.environmentHistory];
  }

  /**
   * Obtém histórico de feedback
   */
  getFeedbackHistory(): UserFeedback[] {
    return [...this.feedbackHistory];
  }

  /**
   * Obtém perfis disponíveis
   */
  getAvailableProfiles(): ConfigProfile[] {
    return Array.from(this.profiles.values());
  }

  /**
   * Aplica perfil específico
   */
  applyProfileByName(profileName: string): boolean {
    const profile = this.profiles.get(profileName);
    if (profile) {
      this.applyProfile(profile);
      return true;
    }
    return false;
  }

  /**
   * Gera relatório de adaptação
   */
  generateAdaptationReport(): any {
    const recentConditions = this.environmentHistory.slice(-20);
    const recentFeedback = this.feedbackHistory.slice(-10);
    
    return {
      currentConfig: this.currentConfig,
      adaptationEnabled: this.adaptationEnabled,
      environmentSummary: {
        avgBackgroundNoise: recentConditions.reduce((sum, c) => sum + c.backgroundNoise, 0) / recentConditions.length,
        avgCpuUsage: recentConditions.reduce((sum, c) => sum + c.cpuUsage, 0) / recentConditions.length,
        avgLatency: recentConditions.reduce((sum, c) => sum + c.latency, 0) / recentConditions.length
      },
      feedbackSummary: {
        totalFalsePositives: recentFeedback.reduce((sum, f) => sum + f.falsePositives, 0),
        totalFalseNegatives: recentFeedback.reduce((sum, f) => sum + f.falseNegatives, 0),
        avgSatisfaction: recentFeedback.reduce((sum, f) => sum + f.userSatisfaction, 0) / recentFeedback.length
      },
      profileChanges: this.getProfileChangeHistory(),
      recommendations: this.generateRecommendations()
    };
  }

  /**
   * Obtém histórico de mudanças de perfil
   */
  private getProfileChangeHistory(): any[] {
    const events = performanceMonitor.getEvents()
      .filter(e => e.type === 'config_profile_applied')
      .slice(-10);
    
    return events.map(e => ({
      timestamp: e.timestamp,
      profileName: e.data.profileName,
      previousProfile: e.data.previousProfile,
      reason: e.data.reason
    }));
  }

  /**
   * Gera recomendações baseadas no histórico
   */
  private generateRecommendations(): string[] {
    const recommendations: string[] = [];
    const recentFeedback = this.feedbackHistory.slice(-5);
    
    if (recentFeedback.length > 0) {
      const avgSatisfaction = recentFeedback.reduce((sum, f) => sum + f.userSatisfaction, 0) / recentFeedback.length;
      
      if (avgSatisfaction < 0.6) {
        recommendations.push('Considerar ajuste manual da sensibilidade');
      }
      
      const totalFalsePositives = recentFeedback.reduce((sum, f) => sum + f.falsePositives, 0);
      if (totalFalsePositives > 5) {
        recommendations.push('Reduzir sensibilidade para diminuir falsos positivos');
      }
      
      const totalFalseNegatives = recentFeedback.reduce((sum, f) => sum + f.falseNegatives, 0);
      if (totalFalseNegatives > 5) {
        recommendations.push('Aumentar sensibilidade para capturar mais fala');
      }
    }
    
    if (this.currentConfig.confidence < 0.7) {
      recommendations.push('Configuração instável - considerar perfil fixo');
    }
    
    return recommendations;
  }

  /**
   * Cleanup
   */
  destroy(): void {
    this.stopMonitoring();
    this.observers = [];
    this.environmentHistory = [];
    this.feedbackHistory = [];
  }
}

// Instância singleton
export const dynamicConfigManager = new DynamicConfigManager();