// Tracks connected users: socketId -> { username, joinedAt }
const connectedUsers = new Map();
const { getBotReply, clearHistory } = require('./botService');

/**
 * Register all Socket.IO event handlers.
 * @param {import('socket.io').Server} io
 */
function handleSocketEvents(io) {
  io.on('connection', (socket) => {
    console.log(`[Socket] New connection: ${socket.id}`);

    // ─── User joins with a username ───────────────────────────────────────────
    socket.on('user:join', ({ username }) => {
      const sanitized = sanitizeUsername(username);
      connectedUsers.set(socket.id, {
        username: sanitized,
        joinedAt: new Date().toISOString(),
      });

      console.log(`[Socket] ${sanitized} joined (${socket.id})`);

      // Notify everyone about the updated user list
      io.emit('users:update', getUserList());

      // Broadcast join notification
      socket.broadcast.emit('chat:system', {
        text: `${sanitized} joined the chat`,
        timestamp: new Date().toISOString(),
        type: 'join',
      });
    });

    // ─── Incoming chat message ────────────────────────────────────────────────
    socket.on('chat:message', ({ text }) => {
      const user = connectedUsers.get(socket.id);
      if (!user) return;

      const sanitizedText = sanitizeMessage(text);
      if (!sanitizedText) return;

      const message = {
        id: `${socket.id}-${Date.now()}`,
        username: user.username,
        text: sanitizedText,
        timestamp: new Date().toISOString(),
      };

      console.log(`[Chat] ${user.username}: ${sanitizedText}`);

      // Broadcast to ALL connected clients (including sender)
      io.emit('chat:message', message);
    });

    // ─── Typing indicator ─────────────────────────────────────────────────────
    socket.on('chat:typing', ({ isTyping }) => {
      const user = connectedUsers.get(socket.id);
      if (!user) return;
      socket.broadcast.emit('chat:typing', {
        username: user.username,
        isTyping,
      });
    });

    // ─── AI Bot message ───────────────────────────────────────────────────────
    socket.on('bot:message', async ({ text }) => {
      const user = connectedUsers.get(socket.id);
      if (!user) return;

      const sanitizedText = sanitizeMessage(text);
      if (!sanitizedText) return;

      console.log(`[Bot] ${user.username} asked: ${sanitizedText}`);

      // Acknowledge the user's message back to them
      socket.emit('bot:user-echo', {
        text: sanitizedText,
        timestamp: new Date().toISOString(),
      });

      // Emit "bot is thinking" indicator
      socket.emit('bot:typing', { isTyping: true });

      try {
        const reply = await getBotReply(socket.id, sanitizedText);
        console.log(`[Bot] Reply: ${reply.slice(0, 80)}...`);

        socket.emit('bot:reply', {
          text: reply,
          timestamp: new Date().toISOString(),
        });
      } catch (err) {
        console.error('[Bot] Error:', err.message);
        socket.emit('bot:reply', {
          text: '⚠️ Something went wrong. Please try again.',
          timestamp: new Date().toISOString(),
        });
      } finally {
        socket.emit('bot:typing', { isTyping: false });
      }
    });

    // ─── Clear bot chat history ───────────────────────────────────────────────
    socket.on('bot:clear', () => {
      clearHistory(socket.id);
      socket.emit('bot:cleared');
    });

    // ─── Disconnection ────────────────────────────────────────────────────────
    socket.on('disconnect', () => {
      const user = connectedUsers.get(socket.id);
      if (user) {
        console.log(`[Socket] ${user.username} disconnected (${socket.id})`);
        connectedUsers.delete(socket.id);
        clearHistory(socket.id);

        io.emit('users:update', getUserList());
        io.emit('chat:system', {
          text: `${user.username} left the chat`,
          timestamp: new Date().toISOString(),
          type: 'leave',
        });
      }
    });
  });
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getUserList() {
  return Array.from(connectedUsers.values()).map((u) => u.username);
}

function sanitizeUsername(name) {
  if (typeof name !== 'string') return 'Anonymous';
  return name.trim().replace(/[<>&"']/g, '').slice(0, 20) || 'Anonymous';
}

function sanitizeMessage(text) {
  if (typeof text !== 'string') return '';
  return text.trim().replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`).slice(0, 500);
}

module.exports = { handleSocketEvents };
