# Сборка: компилируем TypeScript
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig*.json ./
COPY src ./src
RUN npm run build

# Запуск: только прод-зависимости и собранный код
FROM node:24-alpine
ENV NODE_ENV=production \
    DATA_FILE=/data/data.json \
    SESSIONS_DIR=/data/sessions
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
# Данные и сессии — в volume, чтобы пережить пересоздание контейнера
RUN mkdir /data && chown node:node /data
USER node
VOLUME /data
CMD ["node", "dist/bot.js"]
