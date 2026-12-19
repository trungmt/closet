import type { INestApplication } from '@nestjs/common';

/**
 * What every way of starting the API shares: the process itself (main.ts),
 * the tests, and the OpenAPI generation. Keeping it in one place means the
 * tests and the committed spec see the same routes as the running process.
 */
export function configureApp(app: INestApplication): void {
  // The web app and the API share one origin; the API sits under /api (ADR 0019).
  app.setGlobalPrefix('api');
}
