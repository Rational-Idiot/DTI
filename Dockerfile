FROM node:24-slim

WORKDIR /app
COPY package.json ./
COPY server ./server
COPY web ./web
COPY scripts ./scripts

RUN mkdir -p /data && chown -R node:node /app /data
USER node

ENV HOST=0.0.0.0
ENV PORT=8787
ENV DATA_DIR=/data
ENV NODE_ENV=production

EXPOSE 8787
VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8787/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server/index.mjs"]

