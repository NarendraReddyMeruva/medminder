const socketIo = require('socket.io');

let io;
const activeConnections = new Map(); // Map of userId -> Set of socket.id

const initSocket = (server) => {
  io = socketIo(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
      credentials: true
    }
  });

  io.on('connection', (socket) => {
    console.log(`New Socket Client Connected: ${socket.id}`);

    // Register user session
    socket.on('authenticate', (userId) => {
      socket.userId = userId;
      if (!activeConnections.has(userId)) {
        activeConnections.set(userId, new Set());
      }
      activeConnections.get(userId).add(socket.id);
      console.log(`Authenticated socket ${socket.id} for user ${userId}`);
    });

    socket.on('disconnect', () => {
      console.log(`Socket Client Disconnected: ${socket.id}`);
      if (socket.userId && activeConnections.has(socket.userId)) {
        const socketsSet = activeConnections.get(socket.userId);
        socketsSet.delete(socket.id);
        if (socketsSet.size === 0) {
          activeConnections.delete(socket.userId);
        }
        console.log(`Cleared socket registration for user ${socket.userId}`);
      }
    });
  });

  return io;
};

// Send real-time socket message to a specific user
const sendSocketNotification = (userId, eventName, data) => {
  if (io && activeConnections.has(userId.toString())) {
    const sockets = activeConnections.get(userId.toString());
    sockets.forEach((socketId) => {
      io.to(socketId).emit(eventName, data);
    });
    return true;
  }
  return false;
};

module.exports = {
  initSocket,
  sendSocketNotification
};
