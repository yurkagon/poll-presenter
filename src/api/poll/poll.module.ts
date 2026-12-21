import { Module } from '@nestjs/common';

import { RealtimeModule } from '../realtime/realtime.module';
import { TelegramModule } from '../telegram/telegram.module';
import { PollController } from './poll.controller';
import { PollService } from './poll.service';

@Module({
  imports: [RealtimeModule, TelegramModule],
  controllers: [PollController],
  providers: [PollService],
})
export class PollModule {}
