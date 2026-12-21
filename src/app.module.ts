import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { AuthModule } from './api/auth/auth.module';
import { PollModule } from './api/poll/poll.module';
import { PrismaModule } from './infra/prisma/prisma.module';
import { TelegramModule } from './api/telegram/telegram.module';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule, AuthModule, TelegramModule, PollModule],
})
export class AppModule {}
