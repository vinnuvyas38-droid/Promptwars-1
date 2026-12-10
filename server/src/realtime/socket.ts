import { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { env } from '../config/env';
import { logger } from '../utils/logger';

let io: SocketIOServer | null = null;

export function initSocket(httpServer: HttpServer): SocketIOServer {
  const allowedOrigins = env.CLIENT_URL.split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter((o) => Boolean(o) && o !== '*');

  io = new SocketIOServer(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    logger.info('Socket', `Client connected: ${socket.id}`);
    socket.emit('system:connected', {
      status: 'connected',
      timestamp: new Date().toISOString(),
    });

    socket.on('disconnect', () => {
      logger.info('Socket', `Client disconnected: ${socket.id}`);
    });
  });

  return io;
}

export function getIO(): SocketIOServer | null {
  return io;
}

export function emitEvent(event: string, payload: unknown): void {
  if (io) {
    io.emit(event, payload);
  }
}

