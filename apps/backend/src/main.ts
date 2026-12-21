import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './configure-app.js';

const app = await NestFactory.create(AppModule);
configureApp(app);

// On the developer's computer the API listens on loopback only: the phone
// reaches it through the Vite dev server's proxy, never directly (ADR 0019).
await app.listen(Number(process.env.PORT ?? 3000), process.env.HOST ?? '127.0.0.1');
