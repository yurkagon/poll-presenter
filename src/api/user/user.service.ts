import { Injectable, UnauthorizedException } from '@nestjs/common';

import { PrismaService } from '../../infra/prisma/prisma.service';
import type { UserModel } from '../../generated/prisma/models';

export function toSafeUser({ password, ...user }: UserModel) {
  return user;
}

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  findByNickname(nickname: string) {
    return this.prisma.user.findUnique({ where: { nickname } });
  }

  async findByIdForAuth(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      omit: { password: true },
    });
    if (!user) throw new UnauthorizedException('User no longer exists');
    return user;
  }
}
