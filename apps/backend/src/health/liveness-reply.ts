import { ApiProperty } from '@nestjs/swagger';

export class LivenessReply {
  @ApiProperty({ enum: ['ok'] })
  status: 'ok';
}
