import { writeFile } from 'node:fs/promises';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './configure-app.js';
import { buildOpenApiDocument } from './openapi.js';

// Writes the committed spec, apps/backend/openapi.json, from the built code.
// The app is assembled as main.ts assembles it, but never listens.
const app = await NestFactory.create(AppModule, { logger: false });
configureApp(app);
const document = buildOpenApiDocument(app);
await app.close();

await writeFile(
  new URL('../openapi.json', import.meta.url),
  `${JSON.stringify(document, null, 2)}\n`,
);
