FROM node:25-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

FROM node:25-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Subcaminho do deploy (ex.: /escala em https://dominio/escala); vazio = raiz do domínio.
ARG NEXT_PUBLIC_BASE_PATH=""
ENV NEXT_PUBLIC_BASE_PATH=$NEXT_PUBLIC_BASE_PATH
RUN npx prisma generate && npm run build

FROM node:25-alpine AS run
WORKDIR /app
ENV NODE_ENV=production
RUN apk add --no-cache openssl
COPY --from=build /app ./
EXPOSE 3000
# Aplica migrations versionadas e sobe o app
CMD ["sh", "-c", "npx prisma migrate deploy && npm run start"]
