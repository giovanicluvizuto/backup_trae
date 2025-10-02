/**
 * Hybrid Jesus Chat Component
 * Componente principal que usa automaticamente:
 * - OpenAI para PC (melhor qualidade)
 * - Sistema local para Android (gratuito)
 */

import React, { useEffect, useState, useCallback } from 'react';
import { useHybridAIVoice } from '../hooks/use-hybrid-ai-voice';
import { isAndroidDevice, isDesktopDevice } from '../lib/device-detector';
import { androidFixes } from '../lib/android-fixes';

interface HybridJesusChatProps {
  className?: string;
  autoStart?: boolean;
  showDebugInfo?: boolean;
}

export const HybridJesusChat: React.FC<HybridJesusChatProps> = ({
  className = '',
  autoStart = true,
  showDebugInfo = false
}) => {
  const [showStats, setShowStats] = useState(false);
  const [debugMode, setDebugMode] = useState(showDebugInfo);

  // Hook híbrido principal
  const {
    // Estado da conexão
    isConnected,
    isInitializing,
    currentEngine,
    
    // Estado de voz
    isListening,
    isSpeaking,
    isMuted,
    
    // Dados da conversa
    userTranscript,
    jesusTranscript,
    confidence,
    responseTime,
    
    // Informações do dispositivo
    deviceInfo,
    engineRecommendation,
    
    // Erro
    error,
    
    // Ações
    connect,
    disconnect,
    startRecording,
    stopRecording,
    toggleMute,
    getStats
  } = useHybridAIVoice({
    autoStart,
    language: 'pt-BR',
    jesusPersona: 'Você é Jesus Cristo, respondendo com amor, sabedoria e compaixão em português brasileiro.',
    enableCache: true,
    enableOfflineMode: true
  });

  /**
   * Inicialização automática
   */
  useEffect(() => {
    const initializeApp = async () => {
      // Aplicar correções Android se necessário
      if (androidFixes.isAndroid()) {
        console.log('📱 [HybridJesusChat] Android detectado - aplicando correções...');
        androidFixes.applyAndroidFixes();
      }

      if (autoStart && !isConnected && !isInitializing) {
        console.log('🚀 [HybridJesusChat] Auto-inicializando...');
        connect();
      }
    };

    initializeApp();
  }, [autoStart, isConnected, isInitializing, connect]);

  /**
   * Alterna gravação
   */
  const handleToggleRecording = useCallback(async () => {
    try {
      if (isListening) {
        await stopRecording();
      } else {
        await startRecording();
      }
    } catch (error) {
      console.error('❌ [HybridJesusChat] Erro ao alternar gravação:', error);
    }
  }, [isListening, startRecording, stopRecording]);

  /**
   * Reconectar
   */
  const handleReconnect = useCallback(async () => {
    try {
      await disconnect();
      setTimeout(() => connect(), 1000);
    } catch (error) {
      console.error('❌ [HybridJesusChat] Erro ao reconectar:', error);
    }
  }, [disconnect, connect]);

  /**
   * Obter ícone do engine
   */
  const getEngineIcon = () => {
    switch (currentEngine) {
      case 'openai': return '🤖';
      case 'local': return '📱';
      case 'hybrid': return '🔄';
      default: return '❓';
    }
  };

  /**
   * Obter cor do status
   */
  const getStatusColor = () => {
    if (error) return 'text-red-500';
    if (!isConnected) return 'text-gray-500';
    if (isListening) return 'text-green-500';
    if (isSpeaking) return 'text-blue-500';
    return 'text-gray-700';
  };

  /**
   * Renderizar informações de debug
   */
  const renderDebugInfo = () => {
    if (!debugMode) return null;

    const stats = getStats();

    return (
      <div className="bg-gray-100 p-4 rounded-lg text-sm space-y-2">
        <h4 className="font-bold text-gray-800">🔍 Debug Info</h4>
        
        <div className="grid grid-cols-2 gap-2">
          <div>
            <strong>Engine:</strong> {currentEngine} {getEngineIcon()}
          </div>
          <div>
            <strong>Recomendado:</strong> {engineRecommendation}
          </div>
          <div>
            <strong>Dispositivo:</strong> {deviceInfo?.isAndroid ? 'Android' : 'Desktop'}
          </div>
          <div>
            <strong>Navegador:</strong> {deviceInfo?.browser || 'N/A'}
          </div>
          <div>
            <strong>Web Speech:</strong> {deviceInfo?.supportsWebSpeech ? '✅' : '❌'}
          </div>
          <div>
            <strong>GPU:</strong> {deviceInfo?.supportsGPU ? '✅' : '❌'}
          </div>
          <div>
            <strong>Confiança:</strong> {Math.round(confidence * 100)}%
          </div>
          <div>
            <strong>Tempo Resp:</strong> {responseTime}ms
          </div>
        </div>

        {stats && (
          <details className="mt-2">
            <summary className="cursor-pointer font-semibold">📊 Estatísticas Detalhadas</summary>
            <pre className="mt-2 text-xs bg-white p-2 rounded overflow-auto">
              {JSON.stringify(stats, null, 2)}
            </pre>
          </details>
        )}
      </div>
    );
  };

  return (
    <div className={`hybrid-jesus-chat ${className}`}>
      {/* Header com status */}
      <div className="flex items-center justify-between p-4 bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-t-lg">
        <div className="flex items-center space-x-2">
          <span className="text-2xl">✨</span>
          <div>
            <h2 className="text-xl font-bold">Jesus IA Híbrido</h2>
            <p className="text-sm opacity-90">
              {currentEngine === 'openai' ? '🤖 OpenAI (PC)' : '📱 Local (Android)'}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {/* Status indicator */}
          <div className={`w-3 h-3 rounded-full ${
            isConnected ? 'bg-green-400' : 'bg-red-400'
          }`} />
          
          {/* Debug toggle */}
          <button
            onClick={() => setDebugMode(!debugMode)}
            className="p-1 hover:bg-white/20 rounded"
            title="Toggle Debug"
          >
            🔍
          </button>
        </div>
      </div>

      {/* Debug info */}
      {renderDebugInfo()}

      {/* Main chat area */}
      <div className="p-6 bg-white min-h-[400px] flex flex-col">
        {/* Error display */}
        {error && (
          <div className="mb-4 p-3 bg-red-100 border border-red-300 rounded-lg">
            <div className="flex items-center justify-between">
              <span className="text-red-700">❌ {error}</span>
              <button
                onClick={handleReconnect}
                className="text-red-600 hover:text-red-800 underline"
              >
                Reconectar
              </button>
            </div>
          </div>
        )}

        {/* Initialization */}
        {isInitializing && (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="animate-spin text-4xl mb-4">🔄</div>
              <p className="text-gray-600">Inicializando sistema híbrido...</p>
              <p className="text-sm text-gray-500 mt-2">
                Detectando dispositivo e configurando engine ideal
              </p>
            </div>
          </div>
        )}

        {/* Not connected */}
        {!isConnected && !isInitializing && (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="text-6xl mb-4">✨</div>
              <h3 className="text-xl font-semibold text-gray-800 mb-2">
                Jesus IA Híbrido
              </h3>
              <p className="text-gray-600 mb-4">
                Sistema inteligente que usa a melhor tecnologia para seu dispositivo
              </p>
              <button
                onClick={connect}
                className="px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
              >
                🚀 Conectar
              </button>
            </div>
          </div>
        )}

        {/* Connected - Chat interface */}
        {isConnected && (
          <div className="flex-1 flex flex-col">
            {/* Conversation display */}
            <div className="flex-1 space-y-4 mb-6">
              {/* User message */}
              {userTranscript && (
                <div className="flex justify-end">
                  <div className="max-w-[80%] bg-blue-100 p-3 rounded-lg">
                    <p className="text-gray-800">{userTranscript}</p>
                    {confidence > 0 && (
                      <p className="text-xs text-gray-500 mt-1">
                        Confiança: {Math.round(confidence * 100)}%
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Jesus response */}
              {jesusTranscript && (
                <div className="flex justify-start">
                  <div className="max-w-[80%] bg-purple-100 p-3 rounded-lg">
                    <div className="flex items-center space-x-2 mb-2">
                      <span className="text-lg">✨</span>
                      <span className="font-semibold text-purple-800">Jesus</span>
                      {responseTime > 0 && (
                        <span className="text-xs text-gray-500">
                          ({responseTime}ms)
                        </span>
                      )}
                    </div>
                    <p className="text-gray-800">{jesusTranscript}</p>
                  </div>
                </div>
              )}

              {/* Speaking indicator */}
              {isSpeaking && (
                <div className="flex justify-start">
                  <div className="bg-purple-50 p-3 rounded-lg">
                    <div className="flex items-center space-x-2">
                      <div className="animate-pulse text-purple-500">🎵</div>
                      <span className="text-purple-700">Jesus está falando...</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Controls */}
            <div className="flex items-center justify-center space-x-4 p-4 bg-gray-50 rounded-lg">
              {/* Record button */}
              <button
                onClick={handleToggleRecording}
                disabled={isSpeaking}
                className={`w-16 h-16 rounded-full flex items-center justify-center text-2xl transition-all ${
                  isListening
                    ? 'bg-red-500 text-white animate-pulse'
                    : 'bg-blue-500 text-white hover:bg-blue-600'
                } ${isSpeaking ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                {isListening ? '🛑' : '🎤'}
              </button>

              {/* Mute button */}
              <button
                onClick={toggleMute}
                className={`w-12 h-12 rounded-full flex items-center justify-center text-lg transition-all ${
                  isMuted
                    ? 'bg-gray-500 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                {isMuted ? '🔇' : '🔊'}
              </button>

              {/* Disconnect button */}
              <button
                onClick={disconnect}
                className="w-12 h-12 rounded-full flex items-center justify-center text-lg bg-gray-200 text-gray-700 hover:bg-gray-300 transition-all"
              >
                🔌
              </button>
            </div>

            {/* Status text */}
            <div className="text-center mt-2">
              <p className={`text-sm ${getStatusColor()}`}>
                {error ? 'Erro na conexão' :
                 !isConnected ? 'Desconectado' :
                 isListening ? '🎤 Escutando...' :
                 isSpeaking ? '🎵 Falando...' :
                 '✅ Pronto para conversar'}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Engine: {currentEngine} {getEngineIcon()} | 
                {deviceInfo?.isAndroid ? ' Android' : ' Desktop'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default HybridJesusChat;