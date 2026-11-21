FROM node:24-bookworm-slim AS frontend
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci
COPY apps/workbench ./apps/workbench
RUN npm run build

FROM python:3.12-slim-bookworm
WORKDIR /app
COPY services/engine/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY services/engine ./services/engine
COPY --from=frontend /build/apps/workbench/dist /app/web
USER 10001:10001
EXPOSE 8000
CMD ["uvicorn", "services.engine.app:app", "--host", "0.0.0.0", "--port", "8000", "--limit-concurrency", "20", "--timeout-keep-alive", "10"]
