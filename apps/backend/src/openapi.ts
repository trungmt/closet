import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';

/**
 * The API's OpenAPI document, read from the controllers' decorators (ADR 0007).
 * The document's version stays '0': compatibility is tracked by `app-rev` tags
 * and oasdiff, not by this field.
 */
export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder().setTitle('Closet API').setVersion('0').build();
  return SwaggerModule.createDocument(app, config);
}
