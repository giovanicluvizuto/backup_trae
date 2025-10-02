/**
 * Componente de Teste de Debug
 * Verifica se o sistema de debug está funcionando corretamente
 */

import React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useDebugLogs } from '@/hooks/use-debug-logs';
import DebugPanel from '@/components/debug-panel';

export default function DebugTest() {
  const { logs, addLog, clearLogs, isVisible, toggleVisibility } = useDebugLogs();

  const runTests = () => {
    addLog('🧪 Iniciando testes do sistema de debug', 'info', 'system');
    
    // Teste 1: Log de informação
    setTimeout(() => {
      addLog('📊 Teste 1: Log de informação funcionando', 'info', 'system');
    }, 500);

    // Teste 2: Log de sucesso
    setTimeout(() => {
      addLog('✅ Teste 2: Log de sucesso funcionando', 'success', 'system');
    }, 1000);

    // Teste 3: Log de aviso
    setTimeout(() => {
      addLog('⚠️ Teste 3: Log de aviso funcionando', 'warning', 'system');
    }, 1500);

    // Teste 4: Log de erro
    setTimeout(() => {
      addLog('❌ Teste 4: Log de erro funcionando', 'error', 'system');
    }, 2000);

    // Teste 5: Logs de diferentes categorias
    setTimeout(() => {
      addLog('🎤 Teste de categoria: Speech', 'info', 'speech');
      addLog('🔊 Teste de categoria: Audio', 'info', 'audio');
      addLog('🌐 Teste de categoria: Network', 'info', 'network');
      addLog('⚙️ Teste de categoria: System', 'info', 'system');
    }, 2500);

    // Teste 6: Verificar navegador
    setTimeout(() => {
      const userAgent = navigator.userAgent;
      const isAndroid = /Android/i.test(userAgent);
      const isHTTPS = window.location.protocol === 'https:';
      const hasWebSpeech = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
      const hasSynthesis = !!window.speechSynthesis;

      addLog(`🔍 Navegador: ${userAgent.substring(0, 50)}...`, 'info', 'system');
      addLog(`📱 Android: ${isAndroid ? 'Sim' : 'Não'}`, 'info', 'system');
      addLog(`🔒 HTTPS: ${isHTTPS ? 'Sim' : 'Não'}`, isHTTPS ? 'success' : 'warning', 'system');
      addLog(`🎤 Web Speech Recognition: ${hasWebSpeech ? 'Disponível' : 'Indisponível'}`, hasWebSpeech ? 'success' : 'error', 'speech');
      addLog(`🔊 Speech Synthesis: ${hasSynthesis ? 'Disponível' : 'Indisponível'}`, hasSynthesis ? 'success' : 'error', 'audio');
    }, 3000);

    // Teste 7: Teste de permissões
    setTimeout(() => {
      if (navigator.permissions) {
        navigator.permissions.query({ name: 'microphone' as PermissionName }).then(result => {
          addLog(`🎤 Permissão de microfone: ${result.state}`, result.state === 'granted' ? 'success' : 'warning', 'audio');
        }).catch(error => {
          addLog(`❌ Erro ao verificar permissões: ${error.message}`, 'error', 'system');
        });
      } else {
        addLog('⚠️ API de permissões não disponível', 'warning', 'system');
      }
    }, 3500);

    // Finalizar testes
    setTimeout(() => {
      addLog('🎉 Testes de debug concluídos com sucesso!', 'success', 'system');
    }, 4000);
  };

  const testWebSpeech = async () => {
    addLog('🎤 Testando Web Speech API...', 'info', 'speech');

    try {
      // Verificar se a API está disponível
      if (!window.SpeechRecognition && !window.webkitSpeechRecognition) {
        addLog('❌ Web Speech API não disponível', 'error', 'speech');
        return;
      }

      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognition();

      recognition.lang = 'pt-BR';
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => {
        addLog('🎤 Reconhecimento iniciado', 'success', 'speech');
      };

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        const confidence = event.results[0][0].confidence;
        addLog(`📝 Resultado: "${transcript}" (confiança: ${Math.round(confidence * 100)}%)`, 'success', 'speech');
      };

      recognition.onerror = (event) => {
        addLog(`❌ Erro no reconhecimento: ${event.error}`, 'error', 'speech');
      };

      recognition.onend = () => {
        addLog('🎤 Reconhecimento finalizado', 'info', 'speech');
      };

      // Solicitar permissão e iniciar
      addLog('🔐 Solicitando permissão de microfone...', 'info', 'speech');
      recognition.start();

    } catch (error) {
      addLog(`❌ Erro ao testar Web Speech: ${error}`, 'error', 'speech');
    }
  };

  const testSynthesis = () => {
    addLog('🔊 Testando Speech Synthesis...', 'info', 'audio');

    if (!window.speechSynthesis) {
      addLog('❌ Speech Synthesis não disponível', 'error', 'audio');
      return;
    }

    const utterance = new SpeechSynthesisUtterance('Olá! Este é um teste do sistema de síntese de voz.');
    utterance.lang = 'pt-BR';
    utterance.rate = 0.9;
    utterance.pitch = 1.0;

    utterance.onstart = () => {
      addLog('🔊 Síntese iniciada', 'success', 'audio');
    };

    utterance.onend = () => {
      addLog('✅ Síntese concluída', 'success', 'audio');
    };

    utterance.onerror = (event) => {
      addLog(`❌ Erro na síntese: ${event.error}`, 'error', 'audio');
    };

    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="p-4 space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>🧪 Teste do Sistema de Debug</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Button onClick={runTests} className="w-full">
              🧪 Executar Testes de Debug
            </Button>
            
            <Button onClick={testWebSpeech} variant="outline" className="w-full">
              🎤 Testar Web Speech
            </Button>
            
            <Button onClick={testSynthesis} variant="outline" className="w-full">
              🔊 Testar Síntese de Voz
            </Button>
            
            <Button onClick={clearLogs} variant="destructive" className="w-full">
              🗑️ Limpar Logs
            </Button>
          </div>

          <div className="text-sm text-gray-600">
            <p><strong>Total de logs:</strong> {logs.length}</p>
            <p><strong>Debug visível:</strong> {isVisible ? 'Sim' : 'Não'}</p>
          </div>
        </CardContent>
      </Card>

      {/* Debug Panel */}
      <DebugPanel 
        logs={logs}
        isVisible={isVisible}
        onToggle={toggleVisibility}
        onClear={clearLogs}
      />
    </div>
  );
}