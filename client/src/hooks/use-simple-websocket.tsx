import { useState, useEffect, useRef, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import type { Message } from "@shared/schema-sqlite";
import { getWebSocketUrl, logWebSocketDebug } from "@/lib/websocket-config";

export function useSimpleWebSocket(chatId: number | null) {
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const { toast } = useToast();
  const reconnectTimeoutRef = useRef<NodeJS.Timeout>();

  const connect = useCallback(() => {
    if (socket?.readyState === WebSocket.OPEN) return;

    // Usar configuração robusta para WebSocket
    const wsUrl = getWebSocketUrl('/ws');
    
    logWebSocketDebug('🔌 Connecting to WebSocket:', wsUrl);
    logWebSocketDebug('🔌 Current protocol:', window.location.protocol);
    logWebSocketDebug('🔌 Current host:', window.location.host);
    logWebSocketDebug('🔌 Is ngrok:', window.location.host.includes('ngrok'));
    
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      console.log("✅ WebSocket connected");
      setIsConnected(true);
      setSocket(ws);
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };

    ws.onclose = () => {
      console.log("❌ WebSocket disconnected");
      setIsConnected(false);
      setSocket(null);
      
      // Attempt to reconnect after 3 seconds
      reconnectTimeoutRef.current = setTimeout(() => {
        console.log("🔄 Attempting to reconnect...");
        connect();
      }, 3000);
    };

    ws.onerror = (error) => {
      console.error("❌ WebSocket error:", error);
      toast({
        title: "Erro de Conexão",
        description: "Problema ao conectar com o servidor. Tentando reconectar...",
        variant: "destructive",
      });
    };

    ws.onmessage = (event) => {
      try {
        console.log('📨 WebSocket message received:', event.data);
        const { type, payload } = JSON.parse(event.data);
        
        if (type === "message_received" || type === "ai_response") {
          console.log('💬 Adding message to chat:', payload);
          setMessages(prev => [...prev, payload]);
        }
      } catch (error) {
        console.error("❌ Error parsing WebSocket message:", error);
      }
    };

    return ws;
  }, [socket?.readyState, toast]);

  useEffect(() => {
    connect();

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      socket?.close();
    };
  }, []);

  useEffect(() => {
    // Clear messages when chat changes
    if (chatId !== null) {
      console.log('🔄 Chat changed, clearing messages');
      setMessages([]);
    }
  }, [chatId]);

  const sendMessage = useCallback((content: string) => {
    if (!socket || socket.readyState !== WebSocket.OPEN || !chatId) {
      console.error('❌ Cannot send message - socket not ready or no chatId');
      toast({
        title: "Erro de Conexão",
        description: "Não foi possível enviar a mensagem. Verifique sua conexão.",
        variant: "destructive",
      });
      return;
    }

    console.log('📤 Sending message:', content);
    socket.send(JSON.stringify({
      type: "send_message",
      payload: { chatId, content }
    }));
  }, [socket, chatId, toast]);

  return {
    sendMessage,
    messages,
    isConnected,
  };
}