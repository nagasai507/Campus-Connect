FROM node:22-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server.js ./
COPY src ./src
COPY public ./public
COPY scripts/bootstrap.js ./scripts/bootstrap.js
ENV NODE_ENV=production HOST=0.0.0.0 PORT=5000
USER node
EXPOSE 5000
CMD ["node","server.js"]
