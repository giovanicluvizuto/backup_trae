import { useState, useRef, useCallback } from "react";
import { Camera, CameraOff } from "lucide-react";
import { Button } from "@/components/ui/button";

interface EmotionData {
  emotion: string;
  intensity: number;
  confidence: number;
  context: string;
  suggestions: string;
}

interface SimpleCameraProps {
  onEmotionAnalyzed: (emotion: EmotionData) => void;
}

export default function SimpleCamera({ onEmotionAnalyzed }: SimpleCameraProps) {
  const [isActive, setIsActive] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState("");
  const [lastEmotion, setLastEmotion] = useState<EmotionData | null>(null);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const startCamera = useCallback(async () => {
    console.log("🎥 Iniciando câmera...");
    setError("");
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { width: 640, height: 480, facingMode: 'user' } 
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        
        await videoRef.current.play();
        setIsActive(true);
        
        // Análise automática a cada 5 segundos
        intervalRef.current = setInterval(analyzeEmotion, 5000);
        
        console.log("✅ Câmera ativada com sucesso!");
      }
    } catch (err: any) {
      console.error("❌ Erro ao ativar câmera:", err);
      if (err.name === 'NotAllowedError') {
        setError("Permissão negada. Clique no ícone da câmera no navegador e permita o acesso.");
      } else {
        setError("Erro ao acessar câmera: " + (err.message || "Desconhecido"));
      }
    }
  }, []);

  const stopCamera = useCallback(() => {
    console.log("🛑 Parando câmera...");
    
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    
    setIsActive(false);
    console.log("✅ Câmera desativada");
  }, []);

  const analyzeEmotion = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || isAnalyzing) return;
    
    setIsAnalyzing(true);
    console.log("🔍 Analisando expressão facial...");
    
    try {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      
      if (!ctx || video.videoWidth === 0) {
        console.log("⏸️ Vídeo não pronto");
        return;
      }
      
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0);
      
      const imageData = canvas.toDataURL('image/jpeg', 0.8);
      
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
        console.error("❌ Erro na análise:", response.status);
      }
    } catch (err) {
      console.error("❌ Erro ao analisar:", err);
    } finally {
      setIsAnalyzing(false);
    }
  }, [isAnalyzing, onEmotionAnalyzed]);

  const toggleCamera = () => {
    console.log("🔄 Toggle câmera - Estado atual:", isActive);
    if (isActive) {
      stopCamera();
    } else {
      startCamera();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-white font-medium">Análise de Expressões</h3>
      </div>

      <div className="flex gap-3">
        <Button
          onClick={toggleCamera}
          variant={isActive ? "destructive" : "default"}
          size="sm"
        >
          {isActive ? (
            <>
              <CameraOff className="w-4 h-4 mr-2" />
              Desligar
            </>
          ) : (
            <>
              <Camera className="w-4 h-4 mr-2" />
              Ligar Câmera
            </>
          )}
        </Button>

        {isActive && (
          <Button
            onClick={analyzeEmotion}
            disabled={isAnalyzing}
            size="sm"
            variant="outline"
          >
            {isAnalyzing ? "Analisando..." : "Analisar Agora"}
          </Button>
        )}
      </div>

      {error && (
        <div className="text-red-400 text-sm bg-red-900/20 p-2 rounded">
          {error}
        </div>
      )}

      {isActive && (
        <div className="relative">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className="w-full max-w-sm rounded-lg bg-gray-900"
          />
          {isAnalyzing && (
            <div className="absolute top-2 right-2 bg-blue-500 text-white px-2 py-1 rounded text-xs">
              Analisando...
            </div>
          )}
        </div>
      )}

      <canvas ref={canvasRef} className="hidden" />

      {lastEmotion && (
        <div className="bg-gray-700 rounded-lg p-3">
          <div className="text-sm text-gray-300 mb-2">
            Última emoção detectada:
          </div>
          <div className="flex items-center gap-2">
            <span className="text-2xl">
              {lastEmotion.emotion === 'feliz' ? '😊' :
               lastEmotion.emotion === 'triste' ? '😢' :
               lastEmotion.emotion === 'raiva' ? '😠' :
               lastEmotion.emotion === 'surpresa' ? '😲' :
               lastEmotion.emotion === 'medo' ? '😰' :
               lastEmotion.emotion === 'nojo' ? '🤢' : '😐'}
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
        </div>
      )}

      <div className="text-xs text-gray-500 text-center">
        {isActive ? "🟢 Câmera ativa - Análise automática a cada 5s" : "🔴 Câmera desativada"}
      </div>
    </div>
  );
}