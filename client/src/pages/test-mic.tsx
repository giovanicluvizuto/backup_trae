import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';

export default function TestMicPage() {
  const [isRecording, setIsRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [audioContext, setAudioContext] = useState<AudioContext | null>(null);

  // Limpar recursos quando o componente for desmontado
  useEffect(() => {
    return () => {
      if (isRecording) {
        handleStopTest();
      }
    };
  }, []);

  const handleStartTest = async () => {
    try {
      console.log('🎤 [Test] Solicitando acesso ao microfone...');
      setError(null);

      // Solicitar acesso ao microfone
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 24000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        }
      });

      console.log('✅ [Test] Acesso ao microfone concedido');

      // Criar AudioContext para monitorar o nível de áudio
      const audioCtx = new AudioContext({ sampleRate: 24000 });
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      setAudioContext(audioCtx);

      // Criar MediaRecorder
      const recorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus'
      });

      recorder.ondataavailable = (event) => {
        console.log('📊 [Test] Dados de áudio recebidos:', event.data.size, 'bytes');
      };

      setMediaRecorder(recorder);
      setIsRecording(true);
      recorder.start(100); // Capturar dados a cada 100ms

      // Monitorar nível de áudio
      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      let animationId: number;
      
      const updateAudioLevel = () => {
        analyser.getByteFrequencyData(dataArray);
        const average = dataArray.reduce((a, b) => a + b) / dataArray.length;
        setAudioLevel(average);
        animationId = requestAnimationFrame(updateAudioLevel);
      };
      
      updateAudioLevel();

      // Salvar o ID da animação para poder cancelar depois
      (recorder as any).animationId = animationId;

    } catch (err: any) {
      console.error('❌ [Test] Erro ao acessar microfone:', err);
      setError(`Erro ao acessar microfone: ${err.message}`);
    }
  };

  const handleStopTest = () => {
    console.log('🛑 [Test] Parando teste...');
    
    if (mediaRecorder) {
      // Cancelar animação se existir
      if ((mediaRecorder as any).animationId) {
        cancelAnimationFrame((mediaRecorder as any).animationId);
      }
      
      mediaRecorder.stop();
      mediaRecorder.stream.getTracks().forEach(track => track.stop());
      setMediaRecorder(null);
    }

    if (audioContext) {
      audioContext.close();
      setAudioContext(null);
    }

    setIsRecording(false);
    setAudioLevel(0);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 flex flex-col items-center justify-center p-4">
      <div className="bg-white/10 backdrop-blur-md rounded-lg p-8 max-w-md w-full">
        <h1 className="text-2xl font-bold text-white mb-6 text-center">
          Teste do Microfone
        </h1>

        {/* Status da Gravação */}
        <div className="mb-4">
          <p className="text-white">
            Status: {isRecording ? '🟢 Gravando' : '🔴 Parado'}
          </p>
          {isRecording && (
            <div className="mt-2">
              <p className="text-green-400">🎤 Microfone ativo</p>
              <div className="w-full bg-gray-700 rounded-full h-2 mt-2">
                <div 
                  className="bg-green-500 h-2 rounded-full transition-all duration-100" 
                  style={{ width: `${Math.min(audioLevel * 2, 100)}%` }}
                ></div>
              </div>
              <p className="text-xs text-gray-400 mt-1">
                Nível de áudio: {Math.round(audioLevel)}
              </p>
            </div>
          )}
        </div>

        {/* Botões */}
        <div className="flex justify-center mb-6">
          {!isRecording ? (
            <Button
              onClick={handleStartTest}
              disabled={!!error}
              size="lg"
              className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-4 px-8 rounded-full"
            >
              🎤 Iniciar Teste
            </Button>
          ) : (
            <Button
              onClick={handleStopTest}
              size="lg"
              variant="destructive"
              className="bg-red-600 hover:bg-red-700 text-white font-semibold py-4 px-8 rounded-full"
            >
              🛑 Parar Teste
            </Button>
          )}
        </div>

        {/* Informações do Teste */}
        {isRecording && (
          <div className="mb-4 p-3 bg-blue-500/20 rounded-lg">
            <p className="text-blue-200 text-sm">Teste em andamento:</p>
            <p className="text-white text-sm">
              • Microfone: ✅ Funcionando<br/>
              • Sample Rate: 24kHz<br/>
              • Formato: WebM/Opus<br/>
              • Captura: A cada 100ms
            </p>
          </div>
        )}

        {/* Erros */}
        {error && (
          <div className="bg-red-500/20 border border-red-500/50 text-red-200 p-4 rounded-lg">
            <strong>Erro:</strong> {error}
          </div>
        )}
      </div>
    </div>
  );
}