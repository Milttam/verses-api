FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src ./src
COPY scripts ./scripts
COPY data/*.txt ./data/
RUN npm run db:build

USER node
EXPOSE 3000
CMD ["node", "src/server.ts"]
