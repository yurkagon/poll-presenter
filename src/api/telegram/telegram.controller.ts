import { Body, Controller, Headers, HttpCode, Post, ServiceUnavailableException } from '@nestjs/common';

import { TelegramService } from './telegram.service';

interface TelegramUpdate {
  message?: { chat?: { id?: number; type?: string }; text?: string };
}

@Controller('telegram')
export class TelegramController {
  constructor(private readonly telegram: TelegramService) {}

  @Post('webhook')
  @HttpCode(200)
  start(
    @Headers('x-telegram-bot-api-secret-token') secret: string | undefined,
    @Body() update: TelegramUpdate,
  ) {
    this.telegram.verifyWebhook(secret);
    const chat = update?.message?.chat;
    const text = update?.message?.text;
    if (chat?.type !== 'private' || !Number.isSafeInteger(chat.id) || typeof text !== 'string' ||
      !/^\/start(?:@\w+)?(?:\s|$)/.test(text)) {
      return { ok: true };
    }

    const url = this.telegram.miniAppUrl;
    if (!url) throw new ServiceUnavailableException('Telegram Mini App is not configured');

    return {
      method: 'sendMessage',
      chat_id: chat.id,
      text: 'Обери образ, який тобі найбільше сподобався. Маєш один голос.',
      reply_markup: {
        inline_keyboard: [[{ text: 'Відкрити голосування', url }]],
      },
    };
  }
}
