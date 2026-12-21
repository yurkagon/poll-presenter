import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'node:crypto';

const MAX_AGE_SECONDS = 24 * 60 * 60;
const START_PREFIX = 'guest_';

export interface TelegramIdentity {
  telegramId: bigint;
  firstName: string;
  lastName: string | null;
  username: string | null;
  invitedCandidateId: string | null;
}

@Injectable()
export class TelegramService {
  constructor(private readonly config: ConfigService) {}

  get joinUrl() {
    const base = this.botUrl();
    return base ? `${base}?start=vote` : null;
  }

  get miniAppUrl() {
    const base = this.botUrl();
    return base ? `${base}?startapp` : null;
  }

  invitationUrl(candidateId: string) {
    const base = this.botUrl();
    if (!base) throw new ServiceUnavailableException('Telegram bot is not configured');
    return `${base}?startapp=${START_PREFIX}${candidateId}`;
  }

  authenticate(initData: string | undefined): TelegramIdentity {
    const token = this.config.get<string>('TELEGRAM_BOT_TOKEN');
    if (!token) throw new ServiceUnavailableException('Telegram bot is not configured');

    const invalid = new UnauthorizedException('Open the Mini App in Telegram again');
    if (!initData || initData.length > 8192) throw invalid;
    const data = new URLSearchParams(initData);
    const hash = data.get('hash');
    if (!hash || !/^[a-f0-9]{64}$/i.test(hash) || new Set(data.keys()).size !== [...data].length) {
      throw invalid;
    }
    data.delete('hash');
    data.sort();
    const checkString = Array.from(data, ([key, value]) => `${key}=${value}`).join('\n');
    const secret = createHmac('sha256', 'WebAppData').update(token).digest();
    const expected = createHmac('sha256', secret).update(checkString).digest();
    if (!timingSafeEqual(expected, Buffer.from(hash, 'hex'))) throw invalid;

    const issued = Number(data.get('auth_date'));
    const now = Math.floor(Date.now() / 1000);
    if (!Number.isSafeInteger(issued) || issued < now - MAX_AGE_SECONDS || issued > now + 30) {
      throw invalid;
    }

    let user: { id?: number; first_name?: string; last_name?: string; username?: string };
    try {
      user = JSON.parse(data.get('user') || 'null');
    } catch {
      throw invalid;
    }
    if (!user || !Number.isSafeInteger(user.id) || user.id <= 0 || typeof user.first_name !== 'string') {
      throw invalid;
    }

    const startParam = data.get('start_param');
    return {
      telegramId: BigInt(user.id),
      firstName: user.first_name,
      lastName: typeof user.last_name === 'string' ? user.last_name : null,
      username: typeof user.username === 'string' ? user.username : null,
      invitedCandidateId: startParam?.startsWith(START_PREFIX)
        ? startParam.slice(START_PREFIX.length)
        : null,
    };
  }

  verifyWebhook(secret: string | undefined) {
    const configured = this.config.get<string>('TELEGRAM_WEBHOOK_SECRET');
    if (!configured || !secret) throw new UnauthorizedException();
    const received = Buffer.from(secret);
    const expected = Buffer.from(configured);
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
      throw new UnauthorizedException();
    }
  }

  private botUrl() {
    const username = this.config.get<string>('TELEGRAM_BOT_USERNAME')?.replace(/^@/, '');
    return this.config.get<string>('TELEGRAM_BOT_TOKEN') && username && /^[a-zA-Z0-9_]{5,32}$/.test(username)
      ? `https://t.me/${username}`
      : null;
  }
}
