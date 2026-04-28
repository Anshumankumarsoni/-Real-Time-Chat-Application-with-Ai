'use strict';

// ── State ──────────────────────────────────────────────────────────────────
let socket = null;
let currentUsername = '';
let typingTimer = null;
let isTyping = false;
let activeTab = 'group'; // 'group' | 'bot'

// ── DOM refs ───────────────────────────────────────────────────────────────
const joinScreen    = document.getElementById('join-screen');
const chatScreen    = document.getElementById('chat-screen');
const usernameInput = document.getElementById('username-input');
const joinBtn       = document.getElementById('join-btn');
const joinError     = document.getElementById('join-error');

// Group chat
const messageInput  = document.getElementById('message-input');
const sendBtn       = document.getElementById('send-btn');
const messagesEl    = document.getElementById('messages');
const userList      = document.getElementById('user-list');
const userCount     = document.getElementById('user-count');
const connBadge     = document.getElementById('connection-badge');
const typingEl      = document.getElementById('typing-indicator');
const charRemaining = document.getElementById('char-remaining');
const leaveBtn      = document.getElementById('leave-btn');

// AI Bot
const botInput          = document.getElementById('bot-input');
const botSendBtn        = document.getElementById('bot-send-btn');
const botMessagesEl     = document.getElementById('bot-messages');
const botThinking       = document.getElementById('bot-thinking-indicator');
const clearBotBtn       = document.getElementById('clear-bot-btn');
const botCharRemaining  = document.getElementById('bot-char-remaining');

// Tabs & panels
const tabGroup     = document.getElementById('tab-group');
const tabBot       = document.getElementById('tab-bot');
const panelGroup   = document.getElementById('panel-group');
const panelBot     = document.getElementById('panel-bot');
const sidebarUsers = document.getElementById('sidebar-users');
const sidebarBot   = document.getElementById('sidebar-bot');

// ── JOIN SCREEN ────────────────────────────────────────────────────────────
usernameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') joinChat(); });
joinBtn.addEventListener('click', joinChat);

function joinChat() {
  const name = usernameInput.value.trim();
  if (!name) {
    joinError.classList.remove('hidden');
    usernameInput.focus();
    return;
  }
  joinError.classList.add('hidden');
  currentUsername = name;
  initSocket();
}

// ── SOCKET INIT ────────────────────────────────────────────────────────────
function initSocket() {
  socket = io({ transports: ['websocket', 'polling'] });

  socket.on('connect', () => {
    setBadge('connected', '● Connected');
    socket.emit('user:join', { username: currentUsername });
    showChatScreen();
  });

  socket.on('disconnect', () => setBadge('error', '● Disconnected'));
  socket.on('connect_error', () => setBadge('error', '● Error'));

  // Group chat events
  socket.on('chat:message', renderMessage);
  socket.on('chat:system', renderSystem);
  socket.on('users:update', renderUserList);
  socket.on('chat:typing', handleTypingIndicator);

  // Bot events
  socket.on('bot:user-echo', ({ text, timestamp }) => {
    renderBotMessage({ role: 'user', text, timestamp });
  });

  socket.on('bot:reply', ({ text, timestamp }) => {
    renderBotMessage({ role: 'ai', text, timestamp });
  });

  socket.on('bot:typing', ({ isTyping: thinking }) => {
    if (thinking) {
      botThinking.classList.remove('hidden');
    } else {
      botThinking.classList.add('hidden');
    }
  });

  socket.on('bot:cleared', () => {
    botMessagesEl.innerHTML = '';
    showBotWelcome();
  });
}

// ── SCREEN SWITCH ──────────────────────────────────────────────────────────
function showChatScreen() {
  joinScreen.classList.remove('active');
  chatScreen.classList.add('active');
  messageInput.focus();
}

leaveBtn.addEventListener('click', () => {
  socket && socket.disconnect();
  chatScreen.classList.remove('active');
  joinScreen.classList.add('active');
  usernameInput.value = '';
  messagesEl.innerHTML = `
    <div class="empty-state">
      <span class="empty-icon">💬</span>
      <p>No messages yet. Be the first!</p>
    </div>`;
  botMessagesEl.innerHTML = '';
  showBotWelcome();
  userList.innerHTML = '';
  userCount.textContent = '0';
  usernameInput.focus();
  switchTab('group');
});

// ── TAB SWITCHING ──────────────────────────────────────────────────────────
tabGroup.addEventListener('click', () => switchTab('group'));
tabBot.addEventListener('click', ()   => switchTab('bot'));

function switchTab(tab) {
  activeTab = tab;

  if (tab === 'group') {
    panelGroup.classList.add('active');
    panelBot.classList.remove('active');
    tabGroup.classList.add('active');
    tabBot.classList.remove('active');
    tabGroup.setAttribute('aria-pressed', 'true');
    tabBot.setAttribute('aria-pressed', 'false');
    sidebarUsers.classList.remove('hidden');
    sidebarBot.classList.add('hidden');
    messageInput.focus();
  } else {
    panelBot.classList.add('active');
    panelGroup.classList.remove('active');
    tabBot.classList.add('active');
    tabGroup.classList.remove('active');
    tabBot.setAttribute('aria-pressed', 'true');
    tabGroup.setAttribute('aria-pressed', 'false');
    sidebarBot.classList.remove('hidden');
    sidebarUsers.classList.add('hidden');
    botInput.focus();
  }
}

// ── GROUP CHAT — SEND MESSAGE ───────────────────────────────────────────────
sendBtn.addEventListener('click', sendMessage);
messageInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

messageInput.addEventListener('input', () => {
  messageInput.style.height = 'auto';
  messageInput.style.height = Math.min(messageInput.scrollHeight, 120) + 'px';

  const remaining = 500 - messageInput.value.length;
  charRemaining.textContent = remaining;
  charRemaining.parentElement.classList.toggle('warn', remaining < 50);

  if (!isTyping) {
    isTyping = true;
    socket && socket.emit('chat:typing', { isTyping: true });
  }
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => {
    isTyping = false;
    socket && socket.emit('chat:typing', { isTyping: false });
  }, 1500);
});

function sendMessage() {
  const text = messageInput.value.trim();
  if (!text || !socket) return;

  socket.emit('chat:message', { text });
  messageInput.value = '';
  messageInput.style.height = 'auto';
  charRemaining.textContent = '500';
  charRemaining.parentElement.classList.remove('warn');

  clearTimeout(typingTimer);
  isTyping = false;
  socket.emit('chat:typing', { isTyping: false });
}

// ── AI BOT — SEND MESSAGE ──────────────────────────────────────────────────
botSendBtn.addEventListener('click', sendBotMessage);
botInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendBotMessage();
  }
});

botInput.addEventListener('input', () => {
  botInput.style.height = 'auto';
  botInput.style.height = Math.min(botInput.scrollHeight, 120) + 'px';

  const remaining = 1000 - botInput.value.length;
  botCharRemaining.textContent = remaining;
  botCharRemaining.parentElement.classList.toggle('warn', remaining < 100);
});

function sendBotMessage() {
  const text = botInput.value.trim();
  if (!text || !socket) return;

  // Remove welcome screen if present
  const welcome = botMessagesEl.querySelector('.bot-welcome');
  if (welcome) welcome.remove();

  socket.emit('bot:message', { text });

  botInput.value = '';
  botInput.style.height = 'auto';
  botCharRemaining.textContent = '1000';
  botCharRemaining.parentElement.classList.remove('warn');
  botSendBtn.disabled = true;
}

// Suggestion chips
botMessagesEl.addEventListener('click', (e) => {
  const chip = e.target.closest('.suggestion-chip');
  if (chip) {
    botInput.value = chip.dataset.text;
    botInput.dispatchEvent(new Event('input'));
    sendBotMessage();
  }
});

// Clear bot history
clearBotBtn.addEventListener('click', () => {
  if (socket) socket.emit('bot:clear');
});

// ── RENDER HELPERS ─────────────────────────────────────────────────────────
function renderMessage({ id, username, text, timestamp }) {
  clearEmptyState(messagesEl);

  const isOwn = username === currentUsername;
  const div = document.createElement('div');
  div.className = `message ${isOwn ? 'own' : 'other'}`;
  div.dataset.id = id;

  div.innerHTML = `
    <div class="msg-meta">
      <span class="msg-username">${isOwn ? 'You' : escapeHtml(username)}</span>
      <span class="msg-time">${formatTime(timestamp)}</span>
    </div>
    <div class="msg-bubble">${text}</div>
  `;

  messagesEl.appendChild(div);
  scrollToBottom(messagesEl);
}

function renderSystem({ text, timestamp }) {
  clearEmptyState(messagesEl);

  const div = document.createElement('div');
  div.className = 'system-msg';
  div.textContent = `${text}  •  ${formatTime(timestamp)}`;
  messagesEl.appendChild(div);
  scrollToBottom(messagesEl);
}

function renderBotMessage({ role, text, timestamp }) {
  const isUser = role === 'user';

  const div = document.createElement('div');
  div.className = `bot-message ${isUser ? 'user-msg' : 'ai-msg'}`;

  const name    = isUser ? escapeHtml(currentUsername) : 'Mistral AI';
  const avatar  = isUser ? '👤' : '🤖';

  div.innerHTML = `
    <div class="bot-msg-meta">
      ${!isUser ? `<div class="bot-msg-avatar">${avatar}</div>` : ''}
      <span class="bot-msg-name">${name}</span>
      <span class="bot-msg-time">${formatTime(timestamp)}</span>
      ${isUser ? `<div class="bot-msg-avatar" style="margin-left:4px">${avatar}</div>` : ''}
    </div>
    <div class="bot-bubble">${escapeHtml(text)}</div>
  `;

  botMessagesEl.appendChild(div);
  scrollToBottom(botMessagesEl);

  // Re-enable send button after bot replies
  if (!isUser) {
    botSendBtn.disabled = false;
    botInput.focus();
  }
}

function renderUserList(users) {
  userCount.textContent = users.length;
  userList.innerHTML = users.map((u) => `
    <li class="${u === currentUsername ? 'is-me' : ''}">
      <span class="u-dot"></span>
      ${escapeHtml(u)}${u === currentUsername ? ' (you)' : ''}
    </li>
  `).join('');
}

let typingUsers = {};
function handleTypingIndicator({ username, isTyping: typing }) {
  if (username === currentUsername) return;

  if (typing) {
    typingUsers[username] = true;
  } else {
    delete typingUsers[username];
  }

  const names = Object.keys(typingUsers);
  if (names.length === 0) {
    typingEl.classList.add('hidden');
    typingEl.textContent = '';
  } else {
    const label = names.length === 1
      ? `${names[0]} is typing…`
      : `${names.join(', ')} are typing…`;
    typingEl.textContent = label;
    typingEl.classList.remove('hidden');
  }
}

function showBotWelcome() {
  botMessagesEl.innerHTML = `
    <div class="bot-welcome">
      <div class="bot-welcome-icon">🤖</div>
      <h2 class="bot-welcome-title">Hello! I'm Mistral AI</h2>
      <p class="bot-welcome-sub">Ask me anything — code, ideas, explanations, or just have a chat. I remember context within our conversation.</p>
      <div class="bot-suggestions">
        <button class="suggestion-chip" data-text="Explain what Socket.IO does in simple terms">Explain Socket.IO</button>
        <button class="suggestion-chip" data-text="Write a short JavaScript function to debounce input">Debounce function</button>
        <button class="suggestion-chip" data-text="What are the best practices for Node.js APIs?">Node.js best practices</button>
      </div>
    </div>`;
}

function setBadge(type, text) {
  connBadge.textContent = text;
  connBadge.className = `badge badge--${type}`;
}

// ── Utils ──────────────────────────────────────────────────────────────────
function scrollToBottom(el) {
  el.scrollTop = el.scrollHeight;
}

function clearEmptyState(el) {
  const empty = el.querySelector('.empty-state');
  if (empty) empty.remove();
}

function formatTime(isoString) {
  const d = new Date(isoString);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
