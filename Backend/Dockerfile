FROM node:24-bookworm-slim

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src
COPY server.js ./
COPY scripts ./scripts

RUN mkdir -p /app/storage/uploads && chown -R node:node /app/storage
USER node
EXPOSE 5000

CMD ["node", "server.js"]
