FROM node:20-alpine

WORKDIR /app

# Install OpenSSL, which is required by Prisma on Alpine
RUN apk add --no-cache openssl

# Copy package.json and install dependencies
COPY package*.json ./
RUN npm install

# Copy Prisma schema and generate client
COPY prisma ./prisma/
RUN npx prisma generate

# Copy the rest of the application code
COPY . .

# Build the TypeScript project
RUN npm run build

# Expose the API port
EXPOSE 8000

# Default command (will be overridden by docker-compose.yml for specific services)
CMD ["npm", "run", "start"]
