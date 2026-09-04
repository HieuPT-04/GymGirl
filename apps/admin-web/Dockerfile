FROM node:22-alpine AS build

WORKDIR /workspace/apps/admin-web
COPY apps/admin-web/package.json apps/admin-web/package-lock.json ./
COPY packages/contracts /workspace/packages/contracts
RUN npm ci

COPY apps/admin-web ./
ARG VITE_API_URL=/api
ENV VITE_API_URL=${VITE_API_URL}
RUN npm run build

FROM nginx:1.27-alpine

COPY apps/admin-web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /workspace/apps/admin-web/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
