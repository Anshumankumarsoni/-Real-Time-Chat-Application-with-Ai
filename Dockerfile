# ── Stage 1: Base image ───────────────────────────────────────────────────────
# Use the official Node.js 20 LTS image on Alpine Linux.
# Alpine keeps the image small (~50 MB vs ~900 MB for the full Debian image).
FROM node:20-alpine AS base

# Set the working directory inside the container.
# All subsequent commands run relative to this path.
WORKDIR /app

# ── Stage 2: Install dependencies ─────────────────────────────────────────────
# Copy ONLY the manifest files first to leverage Docker's layer cache.
# If package.json hasn't changed, Docker reuses the cached node_modules layer
# and skips re-running npm install on every build.
COPY package*.json ./

# Install production dependencies only (skip devDependencies).
# --omit=dev keeps the image lean and avoids shipping nodemon, etc.
RUN npm ci --omit=dev

# ── Stage 3: Copy source code ──────────────────────────────────────────────────
# Copy the rest of the project files into the container.
# The .dockerignore file excludes node_modules, .git, etc.
COPY . .

# ── Stage 4: Security hardening ───────────────────────────────────────────────
# Run the app as a non-root user for security.
# Alpine includes a built-in "node" user (uid 1000).
USER node

# ── Stage 5: Runtime config ────────────────────────────────────────────────────
# Document which port the app listens on.
# This is informational — the actual mapping happens in `docker run -p`.
EXPOSE 3000

# Set NODE_ENV to production. Express and Socket.IO optimise behaviour
# when this environment variable is set.
ENV NODE_ENV=production

# ── Stage 6: Start the application ────────────────────────────────────────────
# Use the exec form (JSON array) so signals like SIGTERM are passed directly
# to the Node process instead of going through a shell — enables graceful shutdown.
CMD ["node", "server/index.js"]
