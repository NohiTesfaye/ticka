FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
# rewrites are baked in at build time
ARG API_INTERNAL_URL=http://api:3001
ARG QR_INTERNAL_URL=http://qr-service:4000
ENV API_INTERNAL_URL=$API_INTERNAL_URL QR_INTERNAL_URL=$QR_INTERNAL_URL
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
