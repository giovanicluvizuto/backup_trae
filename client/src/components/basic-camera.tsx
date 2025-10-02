import { useState, useRef } from "react";
import { Camera, CameraOff } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function BasicCamera() {
  const [isOn, setIsOn] = useState(false);
  const [status, setStatus] = useState("Pronto para iniciar");
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const toggleCamera = async () => {
    if (isOn) {
      // Parar câmera
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      setIsOn(false);
      setStatus("Câmera parada");
      return;
    }

    // Iniciar câmera
    setStatus("Solicitando acesso...");
    
    try {
      const constraints = { video: true, audio: false };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      
      setStatus("Permissão concedida!");
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play().then(() => {
            setIsOn(true);
            setStatus("Câmera funcionando");
          });
        };
      }
    } catch (error: any) {
      console.error("Erro:", error);
      
      let errorMsg = "Erro desconhecido";
      if (error.name === 'NotAllowedError') {
        errorMsg = "Permissão negada. Clique no ícone da câmera na barra de endereço.";
      } else if (error.name === 'NotFoundError') {
        errorMsg = "Câmera não encontrada";
      } else if (error.name === 'NotSupportedError') {
        errorMsg = "Câmera não suportada";
      }
      
      setStatus(errorMsg);
    }
  };

  return (
    <div className="space-y-4">
      <div className="text-center">
        <h3 className="text-white font-medium mb-2">Teste de Câmera</h3>
        <div className={`inline-block w-3 h-3 rounded-full ${isOn ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`}></div>
      </div>
      
      <Button
        onClick={toggleCamera}
        variant={isOn ? "destructive" : "default"}
        className="w-full"
        size="lg"
      >
        {isOn ? (
          <>
            <CameraOff className="w-5 h-5 mr-2" />
            Parar Câmera
          </>
        ) : (
          <>
            <Camera className="w-5 h-5 mr-2" />
            Ligar Câmera
          </>
        )}
      </Button>

      <div className="text-center text-sm text-blue-300 bg-blue-900/20 p-2 rounded">
        {status}
      </div>

      {/* Área do vídeo */}
      <div className="relative bg-gray-900 rounded-lg overflow-hidden border-2 border-blue-500 min-h-[250px]">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="w-full h-full object-cover"
        />
        
        {isOn && (
          <div className="absolute top-3 left-3 bg-green-500 text-white text-xs px-3 py-1 rounded-full font-medium">
            🔴 AO VIVO
          </div>
        )}
        
        {!isOn && (
          <div className="absolute inset-0 flex items-center justify-center text-white">
            <div className="text-center">
              <Camera className="w-16 h-16 mx-auto mb-3 opacity-50" />
              <p className="text-lg font-medium">Câmera Desligada</p>
              <p className="text-sm opacity-75 mt-1">Clique para ativar</p>
            </div>
          </div>
        )}
      </div>

      <div className="text-xs text-center text-gray-400">
        {isOn ? "🟢 Streaming ativo" : "⚫ Aguardando ativação"}
      </div>
    </div>
  );
}