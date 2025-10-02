import { useState, useRef } from "react";
import { Camera, CameraOff } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function SimpleWebcam() {
  const [isActive, setIsActive] = useState(false);
  const [error, setError] = useState("");
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const startCamera = async () => {
    setError("");
    console.log("🎬 Iniciando câmera...");
    
    try {
      // Verificar se getUserMedia está disponível
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Câmera não suportada pelo navegador");
      }
      
      console.log("📱 Solicitando permissão da câmera...");
      
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false
      });

      console.log("✅ Stream obtido:", stream);

      if (videoRef.current) {
        const video = videoRef.current;
        
        // Limpar stream anterior se existir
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
        
        console.log("📹 Stream conectado, aguardando carregamento...");
        
        // Aguardar metadados e reproduzir
        const handleLoadedMetadata = async () => {
          try {
            console.log("🎬 Metadados carregados, iniciando reprodução...");
            await video.play();
            setIsActive(true);
            console.log("✅ Câmera reproduzindo com sucesso!");
          } catch (playErr) {
            console.error("❌ Erro na reprodução:", playErr);
            // Tentar novamente após um delay
            setTimeout(() => {
              video.play().catch(e => console.log("Segunda tentativa falhou:", e.message));
            }, 500);
          }
        };
        
        // Event listeners
        video.onloadedmetadata = handleLoadedMetadata;
        video.oncanplay = () => {
          console.log("🎬 Vídeo pronto para reproduzir");
          if (!isActive) {
            video.play().catch(console.error);
          }
        };
        
        // Forçar reprodução após timeout se necessário
        setTimeout(() => {
          if (video.readyState >= 2 && !isActive) {
            console.log("🔄 Forçando reprodução...");
            video.play()
              .then(() => {
                setIsActive(true);
                console.log("✅ Reprodução forçada com sucesso!");
              })
              .catch(e => console.error("❌ Reprodução forçada falhou:", e));
          }
        }, 1000);
      }
    } catch (err: any) {
      console.error("❌ Erro na câmera:", err);
      setError("Erro ao acessar câmera: " + err.message);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => {
        track.stop();
        console.log("🛑 Track parado:", track.kind);
      });
      streamRef.current = null;
    }
    
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    
    setIsActive(false);
    console.log("📷 Câmera parada");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-white font-medium">Teste de Câmera</h3>
        <div className={`w-3 h-3 rounded-full ${isActive ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`}></div>
      </div>
      
      <Button
        onClick={isActive ? stopCamera : startCamera}
        variant={isActive ? "destructive" : "default"}
        className="w-full"
      >
        {isActive ? (
          <>
            <CameraOff className="w-4 h-4 mr-2" />
            Parar Câmera
          </>
        ) : (
          <>
            <Camera className="w-4 h-4 mr-2" />
            Ligar Câmera
          </>
        )}
      </Button>

      {error && (
        <div className="text-red-400 text-sm bg-red-900/20 p-2 rounded">
          ❌ {error}
        </div>
      )}

      {/* Área do vídeo */}
      <div className="relative bg-black rounded-lg overflow-hidden border-2 border-blue-500">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="w-full h-auto"
          style={{
            minHeight: '200px',
            maxHeight: '350px',
            objectFit: 'cover',
            backgroundColor: '#000'
          }}
        />
        
        {isActive && (
          <div className="absolute top-2 left-2 bg-blue-500 text-white text-xs px-2 py-1 rounded-full flex items-center gap-1">
            <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
            CÂMERA ATIVA
          </div>
        )}
        
        {!isActive && (
          <div className="absolute inset-0 flex items-center justify-center text-white">
            <div className="text-center">
              <Camera className="w-12 h-12 mx-auto mb-2 opacity-50" />
              <p className="text-sm opacity-75">Clique para ativar a câmera</p>
            </div>
          </div>
        )}
      </div>

      <div className="text-xs text-center text-gray-400">
        {isActive ? "🟢 Câmera funcionando" : "⚫ Câmera desligada"}
      </div>
    </div>
  );
}