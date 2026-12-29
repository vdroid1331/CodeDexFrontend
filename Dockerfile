FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Empty: the gateway serves the page and the APIs from the same address
ENV VITE_PROBLEM_SERVICE_URL= VITE_SUBMISSION_SERVICE_URL= VITE_AUTH_SERVICE_URL= VITE_AI_SERVICE_URL= VITE_SOCKET_SERVICE_URL=/
RUN npm run build

FROM nginx:1.28-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
