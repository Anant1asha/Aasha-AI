# Build native Node dependencies in a separate stage.
FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund --build-from-source

# Run as the unprivileged node user; keep writable data outside the app directory.
FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production \
    PORT=3000 \
    DB_PATH=/data/offline_sync.db
WORKDIR /app
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json server.js ./
RUN mkdir -p /data /work && chown node:node /data /work
USER node
EXPOSE 3000
CMD ["node", "server.js"]
