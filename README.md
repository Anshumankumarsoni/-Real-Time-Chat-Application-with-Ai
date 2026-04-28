# 💬 LiveChat — Real-Time Chat Application

[![Build Status](https://img.shields.io/badge/build-passing-brightgreen)](#)
[![Node.js](https://img.shields.io/badge/Node.js-20%20LTS-green)](#)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-4.x-black)](#)
[![Docker](https://img.shields.io/badge/Docker-ready-blue)](#)
[![License](https://img.shields.io/badge/license-MIT-lightgrey)](#)

A production-ready, real-time chat application built with **Node.js**, **Socket.IO**, and a fully automated **Jenkins + Docker CI/CD pipeline**. Multiple users can join named rooms, send messages instantly, and see live typing indicators — all without page refreshes.

---

## 📸 Screenshots

> **Join Screen**
> ![Join Screen](docs/screenshots/join-screen.png)

> **Chat Room**
> ![Chat Room](docs/screenshots/chat-room.png)

> **Jenkins Pipeline**
> ![Jenkins Pipeline](docs/screenshots/jenkins-pipeline.png)

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        CLIENT BROWSER                       │
│  index.html  ──  style.css  ──  app.js (Socket.IO client)  │
└────────────────────────┬────────────────────────────────────┘
                         │  WebSocket (ws://)
                         │  HTTP (static files)
┌────────────────────────▼────────────────────────────────────┐
│                    NODE.JS SERVER (Express)                  │
│                                                              │
│   server/index.js          ← HTTP server + static serving   │
│   server/socket/           ← Socket.IO event handlers       │
│     socketHandler.js       ← join / message / disconnect    │
└────────────────────────┬────────────────────────────────────┘
                         │
              (runs inside Docker container)
                         │
┌────────────────────────▼────────────────────────────────────┐
│                     CI/CD PIPELINE                           │
│                                                              │
│   GitHub ──webhook──► Jenkins ──build──► Docker Image       │
│                          │                    │             │
│                       Jenkinsfile          Dockerfile       │
│                       (6 stages)          (Alpine Node)     │
└─────────────────────────────────────────────────────────────┘
```

### Data Flow

1. User opens the app → Express serves `index.html`
2. Browser loads `socket.io.js` (served automatically by Socket.IO)
3. Client calls `socket.emit('user:join', { username })`
4. Server registers the user and broadcasts updated user list
5. Any `chat:message` event is received by server and re-broadcast to **all** clients
6. Typing indicators are broadcast to everyone **except** the sender

---

## 🛠️ Tech Stack

| Layer       | Technology              | Purpose                          |
|-------------|-------------------------|----------------------------------|
| Backend     | Node.js 20 LTS          | Runtime                          |
| Framework   | Express 4               | HTTP server + static file serving|
| Real-time   | Socket.IO 4             | WebSocket abstraction            |
| Frontend    | HTML5 / CSS3 / Vanilla JS | No framework, no build step    |
| Container   | Docker (Alpine)         | Packaging & deployment           |
| CI/CD       | Jenkins (Declarative)   | Automated pipeline               |
| Version Ctrl| Git + GitHub            | Source control + webhook trigger |

---

## 📁 Project Structure

```
chat-app/
├── client/                   # Frontend (served as static files)
│   ├── index.html            # Main HTML — join screen + chat screen
│   ├── style.css             # All styles (dark theme, responsive)
│   └── app.js                # Socket.IO client logic
│
├── server/                   # Backend
│   ├── index.js              # Express app + Socket.IO server entry point
│   └── socket/
│       └── socketHandler.js  # All socket event handlers (join/msg/disconnect)
│
├── tests/
│   └── app.test.js           # Basic unit + integration tests
│
├── Dockerfile                # Container definition (multi-stage, Alpine)
├── .dockerignore             # Files excluded from Docker build context
├── Jenkinsfile               # Declarative CI/CD pipeline (6 stages)
├── .gitignore
├── package.json
└── README.md
```

---

## 🚀 Setup Instructions

### Prerequisites

- [Node.js 18+](https://nodejs.org/)
- [Docker](https://www.docker.com/)
- [Git](https://git-scm.com/)

---

### Option 1 — Run Locally (without Docker)

```bash
# 1. Clone the repository
git clone https://github.com/YOUR_USERNAME/chat-app.git
cd chat-app

# 2. Install dependencies
npm install

# 3. Start the server
npm start

# 4. Open in browser
# http://localhost:3000
```

For development with auto-restart:
```bash
npm run dev
```

---

### Option 2 — Run with Docker

```bash
# 1. Build the Docker image
docker build -t chat-app:latest .

# 2. Run the container
docker run -d \
  --name chat-app-container \
  -p 3000:3000 \
  -e NODE_ENV=production \
  chat-app:latest

# 3. Check it's running
docker ps
curl http://localhost:3000/health

# 4. View logs
docker logs -f chat-app-container

# 5. Stop & remove
docker stop chat-app-container
docker rm chat-app-container
```

---

### Option 3 — Run Tests

```bash
npm test
```

---

## 🔁 CI/CD Pipeline

The Jenkins pipeline is defined in `Jenkinsfile` using the **Declarative Pipeline** syntax. It runs automatically on every `git push` to GitHub.

### Pipeline Stages

```
Clone Repository
      │
      ▼
Install Dependencies   (npm ci)
      │
      ▼
Run Tests              (npm test)
      │
      ▼
Build Docker Image     (docker build --tag chat-app:BUILD_NUMBER)
      │
      ▼
Run Docker Container   (docker run -d -p 3000:3000)
      │
      ▼
Health Check           (curl /health — retries up to 30 s)
```

| Stage                | What it does                                              |
|----------------------|-----------------------------------------------------------|
| Clone Repository     | `checkout scm` — gets latest code from GitHub            |
| Install Dependencies | `npm ci` — reproducible install from lock file           |
| Run Tests            | `npm test` — unit + integration tests                    |
| Build Docker Image   | Builds image tagged with build number and `latest`       |
| Run Docker Container | Stops old container, starts new one on port 3000         |
| Health Check         | Polls `/health` endpoint with retries before passing     |

---

## 🔗 GitHub → Jenkins Webhook Setup

### Step 1 — Expose Jenkins to the Internet

If Jenkins is running locally, use [ngrok](https://ngrok.com/) to create a public URL:

```bash
ngrok http 8080
# Copy the Forwarding URL, e.g. https://abc123.ngrok.io
```

### Step 2 — Configure Jenkins Job

1. Open Jenkins → **New Item** → **Pipeline**
2. Under **Pipeline**, set **Definition** to `Pipeline script from SCM`
3. Set **SCM** to `Git`, enter your GitHub repo URL
4. Set **Script Path** to `Jenkinsfile`
5. Under **Build Triggers**, check ✅ **GitHub hook trigger for GITScm polling**
6. Save

### Step 3 — Add Webhook on GitHub

1. Go to your GitHub repo → **Settings** → **Webhooks** → **Add webhook**
2. Fill in:

   | Field         | Value                                              |
   |---------------|----------------------------------------------------|
   | Payload URL   | `https://YOUR_JENKINS_URL/github-webhook/`         |
   | Content type  | `application/json`                                 |
   | Secret        | *(optional, but recommended)*                      |
   | Events        | ✅ Just the **push** event                         |

3. Click **Add webhook**
4. GitHub will send a ping — look for a green ✓ tick

### Step 4 — Install GitHub Plugin in Jenkins

Go to: **Manage Jenkins → Plugins → Available** → search **GitHub Integration** → Install

### Step 5 — Test

```bash
git add .
git commit -m "trigger pipeline"
git push origin main
```

Watch Jenkins start a new build automatically within seconds.

---

## ✨ Features

- ⚡ **Real-time messaging** — WebSocket-powered, zero latency
- 👤 **Usernames** — each user picks a name on join
- 🕐 **Timestamps** — every message shows when it was sent
- ✍️ **Typing indicators** — see when others are composing
- 👥 **Online user list** — live sidebar showing who's connected
- 🔔 **System notifications** — join / leave events
- 🛡️ **Input sanitisation** — XSS prevention on both client and server
- 🐳 **Docker-ready** — runs in an Alpine container < 120 MB
- 🔄 **CI/CD** — full Jenkins pipeline with 6 automated stages
- 📱 **Responsive** — works on mobile, tablet, and desktop

---

## 🔧 Environment Variables

| Variable    | Default      | Description                        |
|-------------|--------------|------------------------------------|
| `PORT`      | `3000`       | Port the server listens on         |
| `NODE_ENV`  | `development`| Set to `production` in containers  |

---

## 🧩 API / Socket Events

### Client → Server

| Event          | Payload                    | Description                    |
|----------------|----------------------------|--------------------------------|
| `user:join`    | `{ username: string }`     | Register username on connect   |
| `chat:message` | `{ text: string }`         | Send a chat message            |
| `chat:typing`  | `{ isTyping: boolean }`    | Broadcast typing state         |

### Server → Client

| Event          | Payload                                         | Description                      |
|----------------|-------------------------------------------------|----------------------------------|
| `chat:message` | `{ id, username, text, timestamp }`             | New message from any user        |
| `chat:system`  | `{ text, timestamp, type }`                     | Join / leave notification        |
| `users:update` | `string[]`                                      | Updated list of connected users  |
| `chat:typing`  | `{ username, isTyping }`                        | Another user's typing state      |

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Commit changes: `git commit -m 'Add my feature'`
4. Push: `git push origin feature/my-feature`
5. Open a Pull Request

---

## 📄 License

MIT © 2024
