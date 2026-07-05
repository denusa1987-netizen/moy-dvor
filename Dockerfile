# Мой Двор — single container: Express serves the mini app + API.
FROM node:22-alpine
WORKDIR /app
COPY . .
WORKDIR /app/server
RUN npm ci --omit=dev
ENV PORT=8080
EXPOSE 8080
CMD ["node", "server.js"]
