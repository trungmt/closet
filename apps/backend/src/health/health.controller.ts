import { Controller, Get, Header } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { LivenessReply } from './liveness-reply.js';

@ApiTags('health')
@Controller('health')
export class HealthController {
  /**
   * Liveness: the process answers HTTP, and nothing more. It depends on no
   * other part, Postgres included, so a slow or absent database never makes a
   * live process look dead (platform.md, Health checks).
   */
  @Get('live')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'getLiveness',
    summary: 'Whether the process answers HTTP',
  })
  @ApiOkResponse({ type: LivenessReply, description: 'The process answers HTTP' })
  live(): LivenessReply {
    return { status: 'ok' };
  }
}
