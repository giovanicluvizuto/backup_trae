# Jesus IA - Voice-enabled AI Chatbot

## Project Overview
Jesus IA is a sophisticated voice-enabled AI chatbot application that simulates conversational interactions with Jesus Christ using OpenAI Realtime API. The system features real-time voice communication, multiple character personas, and mobile-optimized interface.

## Key Features
- **Real-time voice conversation** with Jesus AI using OpenAI Realtime API
- **WebSocket streaming** for low-latency audio communication
- **Multilingual support** (pt-BR, en-US, es-ES, fr-FR, it-IT)
- **Character management system** with configurable personas
- **Translation system** with internationalization support
- **Mobile-optimized interface** with responsive design

## Technology Stack
- **Backend**: Node.js with Express
- **Frontend**: React with Vite
- **Database**: PostgreSQL with Drizzle ORM
- **AI**: OpenAI Realtime API (gpt-4o-realtime-preview)
- **WebSocket**: Real-time audio streaming
- **Audio**: Web Audio API for voice processing

## Database
The application uses PostgreSQL database with the following structure:
- **characters**: Store AI character configurations and prompts
- **app_settings**: Application-wide settings and translations
- **conversations**: User conversation sessions
- **messages**: Individual conversation messages
- **realtime_sessions**: OpenAI Realtime session management
- **users**: User authentication (if implemented)

**Database Restore**: Import from `jesus_ia_data.sql` file included in repository

## Environment Variables
Copy `.env.example` to `.env` and configure:

### Required Variables
- `OPENAI_API_KEY`: OpenAI API key for Realtime API access
- `ADMIN_API_TOKEN`: Admin panel authentication token
- `SESSION_SECRET`: Session encryption secret
- `DATABASE_URL`: PostgreSQL connection string

### Optional Configuration
- `OPENAI_REALTIME_MODEL`: AI model (default: gpt-4o-realtime-preview)
- `NODE_ENV`: Environment (development/production)
- `PORT`: Server port (default: 5000)

## Project Structure
```
â”œâ”€â”€ server/           # Backend API and WebSocket server
â”œâ”€â”€ client/src/       # React frontend application
â”œâ”€â”€ shared/           # Shared types and schemas
â”œâ”€â”€ uploads/          # File upload directory
â”œâ”€â”€ jesus_ia_data.sql # Database backup for restoration
â””â”€â”€ package.json      # Dependencies and scripts
```

## Deployment Notes
- Uses modern Node.js with TypeScript
- PostgreSQL database required with specific schema
- OpenAI Realtime API requires WebSocket support
- Voice features require HTTPS in production
- Character data and translations pre-configured in database

## Key Dependencies
- OpenAI SDK for Realtime API
- Drizzle ORM for database management
- WebSocket server for real-time communication
- Multer for file uploads
- React Query for state management

This application is ready for deployment on platforms that support Node.js, PostgreSQL, and WebSocket connections.
## Arquitetura e Módulos

### Estrutura de Módulos Implementada

####  shared/schema.ts
- **Interfaces TypeScript**: Definições centralizadas para User, Character, Message, Conversation
- **Tipos de API**: ApiResponse, PaginatedResponse para padronização de respostas
- **Validações**: Funções de validação para email, campos obrigatórios, comprimento de strings

####  client/src/lib/
- **api.ts**: Cliente HTTP centralizado com configuração de endpoints, retry e timeout
- **queryClient.ts**: Gerenciamento de estado e cache de dados com hooks React
- **utils.ts**: Utilitários para manipulação de datas, strings, arrays, validações e storage
- **i18n.ts**: Sistema de internacionalização com suporte a múltiplos idiomas

### Melhorias Arquitetônicas

####  Tipagem Forte
- Substituição de tipos ny por tipos específicos
- Interfaces bem definidas para todas as entidades
- Type guards para validação de tipos em runtime

####  Modularização
- Separação clara de responsabilidades
- Reutilização de código através de módulos utilitários
- Centralização de configurações de API

####  Padronização
- Funções utilitárias para operações comuns
- Padrões consistentes para formatação de dados
- Validações centralizadas

### Configuração de Ambiente

#### Variáveis de Ambiente - Cliente (.env.example)
`ash
# API Configuration
VITE_API_URL=http://localhost:3000
VITE_WS_URL=ws://localhost:3000

# Application
VITE_APP_NAME=Jesus IA
VITE_APP_VERSION=1.0.0

# Features
VITE_ENABLE_FACE_DETECTION=true
VITE_ENABLE_EMOTION_ANALYSIS=true
`

#### Variáveis de Ambiente - Servidor (.env.example)
`ash
# Application
NODE_ENV=development
PORT=3000

# Database
DATABASE_URL=postgresql://user:password@localhost:5432/jesus_ia

# OpenAI
OPENAI_API_KEY=your_openai_api_key_here

# Gemini AI
GEMINI_API_KEY=your_gemini_api_key_here
`

