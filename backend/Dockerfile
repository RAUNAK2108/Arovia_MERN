FROM node:20-slim

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev --legacy-peer-deps

COPY . .

RUN mkdir -p /app/storage_data \
    # node:20-slim already ships a non-root `node` user (uid 1000) — the
    # app previously ran as root (the image's default) with no USER
    # directive at all. Own the app + upload-storage directories by that
    # user and switch to it so a container compromise doesn't also hand
    # the attacker root inside the container.
    && chown -R node:node /app

USER node

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD node -e "fetch('http://localhost:8000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["npm", "start"]
