# syntax=docker/dockerfile:1.7

FROM node:20-alpine AS deps

WORKDIR /app

COPY package.json pnpm-lock.yaml .npmrc ./

ARG NPM_REGISTRY=https://mirrors.huaweicloud.com/repository/npm/
RUN npm install -g pnpm@10.29.3 --registry=$NPM_REGISTRY --no-audit --fund=false
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

FROM deps AS dev

EXPOSE 5173

CMD ["pnpm", "dev"]

FROM deps AS build

ARG VITE_API_BASE=""
ENV VITE_API_BASE=$VITE_API_BASE

COPY . .

RUN pnpm run build

FROM nginx:1.27-alpine AS prod

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
