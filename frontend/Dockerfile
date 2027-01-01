FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install --no-audit --no-fund
COPY . .
ARG VITE_API_URL=http://localhost:8000/api/v1
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build
FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
# A .template file here is rendered by nginx's own startup script
# (envsubst substituting $API_ORIGIN) into /etc/nginx/conf.d/default.conf
# before nginx starts — see nginx-templates/default.conf.template for
# why, and for the security headers / CSP this sets.
COPY nginx-templates/default.conf.template /etc/nginx/templates/default.conf.template
# Runtime default matching VITE_API_URL's default above. Override both
# together (same origin) for any deployment where the API isn't on
# localhost:8000 — e.g. `docker run -e API_ORIGIN=https://api.example.com`.
ENV API_ORIGIN=http://localhost:8000
EXPOSE 80
CMD ["nginx","-g","daemon off;"]
