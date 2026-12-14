# apps/reminder-service/Dockerfile

FROM node:22-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY . .

RUN npx prisma generate

EXPOSE 3004

CMD ["node", "--use-system-ca", "-r", "ts-node/register", "src/main.ts"]
