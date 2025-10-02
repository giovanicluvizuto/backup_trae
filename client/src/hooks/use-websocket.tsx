import { useState, useEffect, useRef, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import type { Message } from "@shared/schema-sqlite";

export function useWebSocket(chatId: number | null) {
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const { toast } = useToast();
  const reconnectTimeoutRef = useRef<NodeJS.Timeout>();

  const connect = useCallback(() => {
    if (socket?.readyState === WebSocket.OPEN) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      console.log("WebSocket connected");
      setIsConnected(true);
      setSocket(ws);
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };

    ws.onclose = () => {
      console.log("WebSocket disconnected");
      setIsConnected(false);
      setSocket(null);
      
      // Attempt to reconnect after 3 seconds
      reconnectTimeoutRef.current = setTimeout(() => {
        connect();
      }, 3000);
    };

    ws.onerror = (error) => {
      console.error("WebSocket error:", error);
      toast({
        title: "Erro de Conexão",
        description: "Problema ao conectar com o servidor. Tentando reconectar...",
        variant: "destructive",
      });
    };

    ws.onmessage = (event) => {
      try {
        const { type, payload } = JSON.parse(event.data);
        
        if (type === "message_received" || type === "ai_response") {
          setMessages(prev => [...prev, payload]);
        }
      } catch (error) {
        console.error("Error parsing WebSocket message:", error);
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
      setMessages([]);
    }
  }, [chatId]);

  const sendMessage = useCallback((content: string) => {
    if (!socket || socket.readyState !== WebSocket.OPEN || !chatId) {
      toast({
        title: "Erro de Conexão",
        description: "Não foi possível enviar a mensagem. Verifique sua conexão.",
        variant: "destructive",
      });
      return;
    }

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
