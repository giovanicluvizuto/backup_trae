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

interface CameraEmotionDetectorProps {
  onEmotionAnalyzed: (emotion: EmotionData) => void;
}

export default function CameraEmotionDetector({ onEmotionAnalyzed }: CameraEmotionDetectorProps) {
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
    
    // Verificar se a API está disponível
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError("Seu navegador não suporta acesso à câmera. Use Chrome, Firefox ou Safari atualizado.");
      return;
    }
    
    try {
      console.log("📷 Solicitando permissão da câmera...");
      
      const constraints = {
        video: {
          width: { min: 320, ideal: 640, max: 1280 },
          height: { min: 240, ideal: 480, max: 720 },
          facingMode: 'user'
        },
        audio: false
      };
      
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      console.log("✅ Stream obtido com sucesso:", stream);
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        
        // Aguardar o vídeo carregar
        await new Promise((resolve, reject) => {
          if (!videoRef.current) {
            reject(new Error("Elemento de vídeo não encontrado"));
            return;
          }
          
          videoRef.current.onloadedmetadata = () => {
            console.log("📹 Metadados carregados");
            resolve(true);
          };
          
          videoRef.current.onerror = (e) => {
            console.error("❌ Erro no vídeo:", e);
            reject(new Error("Erro ao carregar vídeo"));
          };
          
          // Timeout de segurança
          setTimeout(() => reject(new Error("Timeout ao carregar vídeo")), 10000);
        });
        
        // Reproduzir vídeo
        await videoRef.current.play();
        console.log("▶️ Vídeo reproduzindo");
        
        setIsActive(true);
        
        // Iniciar análise automática
        intervalRef.current = setInterval(analyzeEmotion, 3000);
        
        console.log("✅ Câmera ativada com sucesso!");
      }
    } catch (err: any) {
      console.error("❌ Erro detalhado:", err);
      let errorMessage = "Erro ao acessar câmera: ";
      
      if (err.name === 'NotAllowedError') {
        errorMessage = "❌ Permissão negada! Clique no ícone da câmera 📷 na barra do navegador e permita o acesso, depois tente novamente.";
      } else if (err.name === 'NotFoundError') {
        errorMessage = "❌ Câmera não encontrada. Verifique se há uma câmera conectada ao seu dispositivo.";
      } else if (err.name === 'NotReadableError') {
        errorMessage = "❌ Câmera já está sendo usada por outro aplicativo. Feche outros programas que possam estar usando a câmera.";
      } else if (err.name === 'OverconstrainedError') {
        errorMessage = "❌ Câmera não atende aos requisitos. Tente uma câmera diferente.";
      } else {
        errorMessage += err.message || "Erro desconhecido. Verifique se sua câmera está funcionando.";
      }
      
      setError(errorMessage);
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
    console.log("🔍 Analisando expressão facial com Gemini AI...");
    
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
        console.log(`🎭 Gemini detectou: ${emotion.emotion} (${emotion.intensity}/10, ${emotion.confidence}%)`);
      } else {
        throw new Error(`Emotion analysis API error: ${response.status}`);
      }
    } catch (err) {
      console.error("❌ Erro ao analisar:", err);
      throw err;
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
          <canvas ref={canvasRef} className="hidden" />
          
          {isAnalyzing && (
            <div className="absolute top-2 right-2 bg-blue-500 text-white px-2 py-1 rounded text-xs flex items-center gap-1">
              <div className="w-2 h-2 bg-white rounded-full animate-pulse" />
              Analisando
            </div>
          )}
        </div>
      )}

      {lastEmotion && (
        <div className="bg-gray-700 rounded-lg p-3 space-y-2">
          <div className="text-sm text-gray-300">Emoção detectada:</div>
          
          <div className="flex items-center gap-3">
            <span className="text-3xl">
              {lastEmotion.emotion === 'feliz' ? '😊' :
               lastEmotion.emotion === 'triste' ? '😢' :
               lastEmotion.emotion === 'raiva' ? '😠' :
               lastEmotion.emotion === 'surpresa' ? '😲' :
               lastEmotion.emotion === 'medo' ? '😰' :
               lastEmotion.emotion === 'nojo' ? '🤢' :
               lastEmotion.emotion === 'concentrado' ? '🤔' :
               lastEmotion.emotion === 'pensativo' ? '🧐' :
               lastEmotion.emotion === 'calmo' ? '😌' : '😐'}
            </span>
            <div className="flex-1">
              <div className="text-white font-medium capitalize">
                {lastEmotion.emotion}
              </div>
              <div className="text-sm text-gray-400">
                Intensidade: {lastEmotion.intensity}/10 • Confiança: {lastEmotion.confidence}%
              </div>
            </div>
          </div>
          
          <div className="text-sm text-blue-300 bg-blue-900/20 p-2 rounded">
            <strong>Como responder:</strong> {lastEmotion.suggestions}
          </div>
        </div>
      )}

      <div className="text-xs text-gray-500 text-center">
        {isActive ? "🟢 Análise ativa com Gemini AI" : "🔴 Câmera desativada"}
      </div>
    </div>
  );
}