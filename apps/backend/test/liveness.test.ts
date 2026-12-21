import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';

// Red without: the route under the /api prefix, and its Cache-Control header.
describe('the liveness check', () => {
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    await app.close();
  });

  it('answers 200 with status ok under /api', async () => {
    const response = await fetch(`${baseUrl}/api/health/live`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });

  it('is never cached, so a proxy cannot answer for a dead process', async () => {
    const response = await fetch(`${baseUrl}/api/health/live`);

    expect(response.headers.get('cache-control')).toBe('no-store');
  });
});
