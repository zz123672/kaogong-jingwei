# ---------- 构建阶段：编译前端 ----------
FROM node:22-slim AS web
WORKDIR /app/web
COPY web/package*.json ./
RUN npm ci || npm install
COPY web/ ./
RUN npm run build

# ---------- 运行阶段：Node + SQLite ----------
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8787
# better-sqlite3 使用预编译二进制；如构建失败再装 build-essential
COPY package*.json ./
RUN npm ci --omit=dev || npm install --omit=dev
COPY server/ ./server/
COPY --from=web /app/web/dist ./web/dist
# 持久化目录（Railway/Render 挂载卷到这里）
RUN mkdir -p /data
ENV DB_PATH=/data/app.db
EXPOSE 8787
# 首次启动自动建库灌数据
CMD ["sh", "-c", "node server/scripts/seed.js && node server/src/index.js"]
