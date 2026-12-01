# Budowanie z katalogu głównego repo: docker build -f backend/Dockerfile -t flagler .
FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app
# Bez npm install: backend nie ma zależności (node:sqlite jest wbudowane w Node 22).
COPY backend/ ./backend/
# Frontend (katalog web/) nie istnieje jeszcze w repo. Po jego dodaniu odkomentuj:
# COPY web/ ./web/
RUN mkdir -p /app/backend/data && useradd --system --uid 10001 --no-create-home flagler \
    && chown -R flagler:flagler /app/backend/data
USER flagler
WORKDIR /app/backend
VOLUME ["/app/backend/data"]
EXPOSE 8787
ENV PORT=8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8787)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/server.js"]
