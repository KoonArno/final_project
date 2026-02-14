# File: face-attendance-system/api/Dockerfile

FROM node:18-bullseye-slim

WORKDIR /app

# Copy package files and install dependencies
COPY package*.json ./
RUN npm install

# Copy Prisma schema
COPY prisma ./prisma/

# Copy the rest of the application code
COPY . .

# Generate Prisma Client
RUN npx prisma generate

EXPOSE 8000

# ⭐️ เพิ่มส่วนนี้: รันคำสั่งสร้างตารางก่อน start server
CMD npx prisma db push --accept-data-loss && npm start