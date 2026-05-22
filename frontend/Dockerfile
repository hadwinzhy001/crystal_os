FROM node:20-alpine AS build

WORKDIR /app

COPY package.json pnpm-lock.yaml .npmrc ./

ARG NPM_REGISTRY=https://mirrors.huaweicloud.com/repository/npm/
RUN npm install -g pnpm@10.29.3 --registry=$NPM_REGISTRY --no-audit --fund=false
RUN pnpm install --frozen-lockfile

ARG VITE_API_BASE=""
ENV VITE_API_BASE=$VITE_API_BASE

COPY . .

RUN pnpm run build

FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
