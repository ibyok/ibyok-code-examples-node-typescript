# IBYOK Node.js/TypeScript Examples
# Multi-stage build for minimal image size

FROM node:20-slim AS base

# Set environment variables
ENV NODE_ENV=production

WORKDIR /app

# Install dependencies in a separate layer for caching
FROM base AS dependencies

# Copy only package files first for better caching
COPY package.json package-lock.json* ./

# Install all dependencies (including dev for tsx)
RUN npm install

# Final stage
FROM dependencies AS runtime

# Copy the rest of the application
COPY . .

# Default command shows help
CMD ["node", "-e", "console.log('IBYOK Node.js/TypeScript Examples\\n\\nAvailable examples:\\n  npx tsx examples/00-validate-env.ts\\n  npx tsx examples/01-validate-key.ts\\n  npx tsx examples/02-key-info.ts\\n  npx tsx examples/03-get-key-value.ts\\n  npx tsx examples/04-modeinfo-guard.ts\\n  npx tsx examples/05-usage-summary.ts\\n  npx tsx examples/10-openai-example.ts\\n  npx tsx examples/11-anthropic-example.ts\\n  npx tsx examples/12-gemini-example.ts\\n\\nRun with: docker compose up --build')"]
