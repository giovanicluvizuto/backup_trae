export interface WebSocketMessage {
  type: string;
  payload: any;
}

export function createWebSocketConnection(url: string): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    
    ws.onopen = () => resolve(ws);
    ws.onerror = () => reject(new Error("Failed to connect to WebSocket"));
    
    // Set a timeout for connection
    setTimeout(() => {
      if (ws.readyState === WebSocket.CONNECTING) {
        ws.close();
        reject(new Error("WebSocket connection timeout"));
      }
    }, 5000);
  });
}

export function sendWebSocketMessage(ws: WebSocket, message: WebSocketMessage): boolean {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(message));
    return true;
  }
  return false;
}
