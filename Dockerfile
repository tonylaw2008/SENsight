# Use official Node.js 22 image
FROM node:22-alpine AS builder

# Set working directory
WORKDIR /app

# Install pnpm (following the user's rule to always use pnpm)
RUN corepack enable pnpm

# Copy package.json and pnpm-lock.yaml (if exists)
COPY package.json pnpm-lock.yaml* ./

# Install dependencies
RUN pnpm install --frozen-lockfile --ignore-scripts || pnpm install --ignore-scripts

# Copy all source files
COPY . .

# Build the frontend application
RUN pnpm run build

# --- Runtime Stage ---
FROM node:22-alpine AS runner

WORKDIR /app

# Install pnpm
RUN corepack enable pnpm

# Copy package.json and install only production dependencies
COPY package.json pnpm-lock.yaml* ./
RUN pnpm install --prod --frozen-lockfile --ignore-scripts || pnpm install --prod --ignore-scripts

# Copy the built frontend assets from the builder stage
COPY --from=builder /app/dist ./dist

# Copy the server and its local modules
COPY server.js ./
COPY lib ./lib

# Expose the port (update if your server.js uses a different port)
EXPOSE 3000

# Set environment variable for production
ENV NODE_ENV=production

# Start the server
CMD ["node", "server.js"]
