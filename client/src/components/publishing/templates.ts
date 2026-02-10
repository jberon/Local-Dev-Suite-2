export function getDockerfileContent(): string {
  return `FROM node:18-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./
RUN npm ci --only=production

# Copy source files
COPY . .

# Build the application
RUN npm run build

# Production image
FROM node:18-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

# Copy built files
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./

EXPOSE 3000

CMD ["node", "dist/index.js"]`;
}

export function getDockerComposeContent(safeName: string): string {
  return `version: '3.8'

services:
  app:
    build: .
    container_name: ${safeName}
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=postgresql://postgres:postgres@db:5432/${safeName}
    depends_on:
      db:
        condition: service_healthy
    restart: unless-stopped

  db:
    image: postgres:15-alpine
    container_name: ${safeName}_db
    environment:
      - POSTGRES_USER=postgres
      - POSTGRES_PASSWORD=postgres
      - POSTGRES_DB=${safeName}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
      timeout: 5s
      retries: 5
    restart: unless-stopped

volumes:
  postgres_data:`;
}

export function getEnvTemplateContent(projectName: string, safeName: string): string {
  return `# ${projectName} Environment Configuration

# Database
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/${safeName}

# Server
PORT=3000
NODE_ENV=development

# Add your API keys below
# OPENAI_API_KEY=your-key-here
# STRIPE_SECRET_KEY=your-key-here
`;
}

export function getMakefileContent(projectName: string): string {
  return `# ${projectName} Makefile

.PHONY: install dev build start docker-build docker-up docker-down clean

# Development
install:
\tnpm install

dev:
\tnpm run dev

build:
\tnpm run build

start:
\tnpm start

# Docker
docker-build:
\tdocker-compose build

docker-up:
\tdocker-compose up -d

docker-down:
\tdocker-compose down

docker-logs:
\tdocker-compose logs -f

# Database
db-push:
\tnpm run db:push

db-migrate:
\tnpm run db:migrate

# Clean
clean:
\trm -rf node_modules dist .next
`;
}
