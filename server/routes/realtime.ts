import { WebSocket, WebSocketServer } from 'ws';
import { OpenAIRealtimeClient } from '../realtime-client';

// WebSocket proxy for OpenAI Realtime API
export function setupRealtimeWebSocket(server: any) {
  const wss = new WebSocketServer({ 
    noServer: true,
    // Allow connections from any origin (including ngrok)
    verifyClient: (info) => {
      console.log(`🔍 WebSocket connection attempt from origin: ${info.origin}`);
      console.log(`🔍 WebSocket headers:`, info.req.headers);
      return true; // Accept all connections for development
    }
  });

  console.log('🚀 OpenAI Realtime WebSocket server initialized');

  wss.on('connection', async (clientWs, request) => {
    const clientIP = request.socket.remoteAddress;
    const userAgent = request.headers['user-agent'];
    console.log('🔌 New realtime connection from client');
    console.log(`📱 Client IP: ${clientIP}`);
    console.log(`🌐 User Agent: ${userAgent}`);
    console.log(`🔗 Request URL: ${request.url}`);

    let realtimeClient: OpenAIRealtimeClient | null = null;

    try {
      // Create OpenAI Realtime client
      realtimeClient = new OpenAIRealtimeClient();

      // Forward events from OpenAI to client
      realtimeClient.on('connected', () => {
        console.log('✅ OpenAI Realtime: Client connected, forwarding to browser');
      });

      realtimeClient.on('session_created', (session: any) => {
        clientWs.send(JSON.stringify({
          type: 'session.created',
          session
        }));
      });

      realtimeClient.on('user_speech_started', () => {
        clientWs.send(JSON.stringify({
          type: 'input_audio_buffer.speech_started'
        }));
      });

      realtimeClient.on('user_speech_stopped', () => {
        clientWs.send(JSON.stringify({
          type: 'input_audio_buffer.speech_stopped'
        }));
      });

      realtimeClient.on('user_transcript', (transcript: string) => {
        clientWs.send(JSON.stringify({
          type: 'conversation.item.input_audio_transcription.completed',
          transcript
        }));
      });

      realtimeClient.on('character_transcript_delta', (delta: string) => {
        clientWs.send(JSON.stringify({
          type: 'response.audio_transcript.delta',
          delta
        }));
      });

      realtimeClient.on('character_audio_delta', (delta: string) => {
        clientWs.send(JSON.stringify({
          type: 'response.audio.delta',
          delta
        }));
      });

      realtimeClient.on('character_response_done', () => {
        clientWs.send(JSON.stringify({
          type: 'response.audio_transcript.done'
        }));
      });

      realtimeClient.on('audio_buffer_committed', () => {
        clientWs.send(JSON.stringify({
          type: 'input_audio_buffer.committed'
        }));
      });

      realtimeClient.on('response_created', () => {
        clientWs.send(JSON.stringify({
          type: 'response.created'
        }));
      });

      realtimeClient.on('character_output_added', (item: any) => {
        clientWs.send(JSON.stringify({
          type: 'response.output_item.added',
          item
        }));
      });

      realtimeClient.on('character_content_added', (part: any) => {
        clientWs.send(JSON.stringify({
          type: 'response.content_part.added',
          part
        }));
      });

      realtimeClient.on('error', (error: any) => {
        console.error('❌ OpenAI Realtime error:', error);
        clientWs.send(JSON.stringify({
          type: 'error',
          error
        }));
      });

      realtimeClient.on('disconnected', (event: any) => {
        console.log('🔌 OpenAI Realtime disconnected:', event);
        clientWs.close();
      });

      // Handle messages from client
      clientWs.on('message', async (data) => {
        try {
          const event = JSON.parse(data.toString());
          
          // Log different types of events with details
          if (event.type === 'input_audio_buffer.append') {
            const audioLength = event.audio ? event.audio.length : 0;
            console.log(`🎤 Audio data received: ${audioLength} bytes (base64)`);
            
            // Log audio stats occasionally
            if (Math.random() < 0.01) { // 1% chance
              console.log(`📊 Audio sample: ${event.audio ? event.audio.substring(0, 50) + '...' : 'empty'}`);
            }
          } else if (event.type === 'session.update') {
            console.log('⚙️ Session update received');
            console.log(`🎯 Voice: ${event.session?.voice || 'not specified'}`);
            console.log(`🔊 Audio format: ${event.session?.input_audio_format || 'not specified'}`);
          } else {
            console.log(`📨 Client event: ${event.type}`);
          }
          
          // Forward client events to OpenAI
          if (realtimeClient) {
            realtimeClient.send(event);
          }
        } catch (error) {
          console.error('❌ Error handling client message:', error);
          console.error('📄 Raw message data:', data.toString().substring(0, 200));
        }
      });

      // Handle client disconnect
      clientWs.on('close', () => {
        console.log('🔌 Client disconnected from realtime');
        if (realtimeClient) {
          realtimeClient.disconnect();
        }
      });

      // Connect to OpenAI Realtime API with error handling
      try {
        await realtimeClient.connect();
      } catch (error: any) {
        if (error.message.includes('INVALID_API_KEY')) {
          console.error('❌ Invalid OpenAI API key detected');
          // Send specific error code to frontend to stop infinite retries
          clientWs.send(JSON.stringify({
            type: 'error',
            error: {
              type: 'invalid_api_key',
              code: 'INVALID_OPENAI_KEY',
              message: 'Configuração inválida do OpenAI. Contate o administrador.'
            }
          }));
          clientWs.close(4401, 'Invalid API key'); // Custom close code
          return;
        }
        throw error; // Re-throw other errors
      }

    } catch (error) {
      console.error('❌ Failed to setup realtime connection:', error);
      clientWs.send(JSON.stringify({
        type: 'error',
        error: {
          message: 'Failed to connect to OpenAI Realtime API',
          details: error
        }
      }));
      clientWs.close();
    }
  });

  // Manual upgrade handling for /api/realtime path only
  server.on('upgrade', (req: any, socket: any, head: any) => {
    if (req.url?.startsWith('/api/realtime')) {
      console.log('🔗 WebSocket upgrade for /api/realtime');
      wss.handleUpgrade(req, socket, head, (ws: WebSocket) => {
        wss.emit('connection', ws, req);
      });
    }
    // Leave other paths (like Vite HMR /?token=...) for other handlers
  });

  return wss;
}