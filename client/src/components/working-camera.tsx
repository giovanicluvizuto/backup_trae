import { useState, useRef, useEffect } from "react";
import { Camera, CameraOff } from "lucide-react";
import { Button } from "@/components/ui/button";

interface EmotionData {
  emotion: string;
  intensity: number;
  confidence: number;
  context: string;
  suggestions: string;
}

interface WorkingCameraProps {
  onEmotionAnalyzed: (emotion: EmotionData) => void;
}

export default function WorkingCamera({ onEmotionAnalyzed }: WorkingCameraProps) {
  const [isOn, setIsOn] = useState(false);
  const [error, setError] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [lastEmotion, setLastEmotion] = useState<EmotionData | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const activateCamera = async () => {
    console.log("🚀 Ativando câmera...");
    setError("");
    
    try {
      // Forçar uma nova solicitação de permissão
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { 
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user'
        },
        audio: false
      });
      
      console.log("✅ Stream obtido!", stream);
      console.log("📊 Tracks de vídeo:", stream.getVideoTracks().length);
      
      if (videoRef.current && stream) {
        const video = videoRef.current;
        
        // Limpar qualquer stream anterior
        if (video.srcObject) {
          const oldStream = video.srcObject as MediaStream;
          oldStream.getTracks().forEach(track => track.stop());
        }
        
        // Conectar novo stream
        video.srcObject = stream;
        streamRef.current = stream;
        
        // Configurar propriedades
        video.autoplay = true;
        video.playsInline = true;
        video.muted = true;
        video.controls = false;
        
        console.log("📹 Stream conectado ao vídeo!");
        
        // Aguardar e forçar reprodução
        const playVideo = async () => {
          try {
            await video.play();
            setIsOn(true);
            console.log("✅ Vídeo reproduzindo com sucesso!");
            
            // Verificar se está realmente reproduzindo
            setTimeout(() => {
              if (video.videoWidth > 0 && video.videoHeight > 0) {
                console.log(`📏 Dimensões do vídeo: ${video.videoWidth}x${video.videoHeight}`);
                setVideoReady(true);
                // Iniciar análise após confirmar que está funcionando
                setTimeout(startAnalysis, 2000);
              } else {
                console.log("⚠️ Vídeo sem dimensões - tentando novamente...");
                video.play().catch(console.error);
              }
            }, 1000);
            
          } catch (playErr) {
            console.error("❌ Erro na reprodução:", playErr);
            setError("Erro ao reproduzir: " + playErr);
            
            // Tentar alternativa
            setTimeout(() => {
              video.play().catch(e => console.log("Tentativa alternativa falhou:", e));
            }, 1000);
          }
        };
        
        // Múltiplas tentativas de reprodução
        video.onloadedmetadata = () => {
          console.log("📹 Metadados carregados!");
          playVideo();
        };
        
        // Fallback imediato
        setTimeout(playVideo, 500);
        
        video.onerror = (e) => {
          console.error("❌ Erro no elemento video:", e);
          setError("Erro no elemento de vídeo");
        };
        
      } else {
        console.error("❌ Elemento de vídeo não encontrado!");
        console.log("📊 videoRef.current:", videoRef.current);
        console.log("📊 stream:", stream);
        throw new Error("Elemento de vídeo não encontrado");
      }
    } catch (err: any) {
      console.error("❌ Erro completo:", err);
      setError("Erro ao acessar câmera: " + err.message);
      
      // Tentar diagnóstico
      if (err.name === 'NotAllowedError') {
        setError("❌ Permissão negada. Permita o acesso à câmera.");
      } else if (err.name === 'NotFoundError') {
        setError("❌ Câmera não encontrada.");
      } else if (err.name === 'NotSupportedError') {
        setError("❌ Câmera não suportada.");
      }
    }
  };

  const deactivateCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsOn(false);
    setVideoReady(false);
    setError("");
    console.log("📷 Câmera desligada");
  };

  const startAnalysis = () => {
    console.log("🔄 Iniciando análise automática...");
    setInterval(analyzeFrame, 5000);
  };

  const analyzeFrame = async () => {
    if (!videoRef.current || !canvasRef.current || analyzing || !isOn) return;
    
    setAnalyzing(true);
    
    try {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      
      if (!ctx) return;
      
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      ctx.drawImage(video, 0, 0);
      
      const imageData = canvas.toDataURL('image/jpeg', 0.8);
      
      console.log("📸 Analisando expressão...");
      
      const response = await fetch('/api/analyze-emotion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageData })
      });
      
      if (response.ok) {
        const emotion: EmotionData = await response.json();
        setLastEmotion(emotion);
        onEmotionAnalyzed(emotion);
        console.log(`🎭 Emoção: ${emotion.emotion} (${emotion.intensity}/10)`);
      } else {
        throw new Error(`API error: ${response.status}`);
      }
    } catch (err) {
      console.error("❌ Erro na análise:", err);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-white font-medium">Análise de Expressões</h3>
        <div className={`w-2 h-2 rounded-full ${isOn ? 'bg-green-500' : 'bg-red-500'}`}></div>
      </div>
      
      <Button
        onClick={isOn ? deactivateCamera : activateCamera}
        variant={isOn ? "destructive" : "default"}
        className="w-full"
      >
        {isOn ? (
          <>
            <CameraOff className="w-4 h-4 mr-2" />
            Desligar Câmera
          </>
        ) : (
          <>
            <Camera className="w-4 h-4 mr-2" />
            Ativar Câmera
          </>
        )}
      </Button>

      {error && (
        <div className="text-red-400 text-sm bg-red-900/20 p-2 rounded">
          {error}
        </div>
      )}

      {isOn && (
        <div className="space-y-3">
          <div className="relative bg-gray-900 rounded-lg border border-gray-600 overflow-hidden">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-auto"
              style={{ 
                minHeight: '200px',
                maxHeight: '300px',
                objectFit: 'cover',
                display: 'block'
              }}
            />
            
            {/* Overlay para mostrar status */}
            <div className="absolute top-2 right-2 bg-black/50 text-white text-xs px-2 py-1 rounded">
              🔴 AO VIVO
            </div>
            
            {analyzing && (
              <div className="absolute bottom-2 left-2 right-2 bg-black/70 text-center text-blue-400 text-sm py-1 rounded">
                🔍 Analisando expressão...
              </div>
            )}
          </div>
        </div>
      )}

      <canvas ref={canvasRef} style={{ display: 'none' }} />

      {lastEmotion && (
        <div className="bg-gray-700 rounded-lg p-3 space-y-2">
          <div className="text-sm text-gray-300">Última análise:</div>
          <div className="flex items-center gap-3">
            <span className="text-2xl">
              {lastEmotion.emotion === 'feliz' ? '😊' :
               lastEmotion.emotion === 'triste' ? '😢' :
               lastEmotion.emotion === 'neutro' ? '😐' :
               lastEmotion.emotion === 'calmo' ? '😌' : '🤔'}
            </span>
            <div>
              <div className="text-white font-medium capitalize">
                {lastEmotion.emotion}
              </div>
              <div className="text-sm text-gray-400">
                Intensidade: {lastEmotion.intensity}/10
              </div>
            </div>
          </div>
          
          <div className="text-xs text-blue-300 bg-blue-900/20 p-2 rounded">
            {lastEmotion.suggestions}
          </div>
        </div>
      )}

      <div className="text-xs text-gray-500 text-center">
        {isOn ? "🟢 Câmera ativa - Análise automática a cada 5s" : "🔴 Câmera desativada"}
      </div>
    </div>
  );
}