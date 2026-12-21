import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';

import type { Candidate, DisplaySettings, MiniAppSnapshot, RankedCandidate, TelegramVoter } from '../../../shared/types';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import type { TelegramIdentity } from '../telegram/telegram.service';
import type { CreateCandidateDto } from './poll.dto';

const displayId = 1;
const defaultDisplay = { showRanking: true, showQr: true };
const candidateFields = { id: true, firstName: true, lastName: true } as const;
const alphabetical: Prisma.CandidateOrderByWithRelationInput[] = [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }];

@Injectable()
export class PollService {
  constructor(private readonly prisma: PrismaService) {}

  async getCandidate(id: string): Promise<Candidate> {
    const candidate = await this.prisma.candidate.findUnique({
      where: { id },
      select: candidateFields,
    });
    if (!candidate) throw new NotFoundException('Participant not found');
    return candidate;
  }

  addCandidate(data: CreateCandidateDto): Promise<Candidate> {
    return this.prisma.candidate.create({ data, select: candidateFields });
  }

  async renameCandidate(id: string, data: CreateCandidateDto): Promise<Candidate> {
    try {
      return await this.prisma.candidate.update({ where: { id }, data, select: candidateFields });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundException('Participant not found');
      }
      throw error;
    }
  }

  async getDisplay(): Promise<DisplaySettings> {
    return await this.prisma.displaySettings.findUnique({
      where: { id: displayId },
      select: { showRanking: true, showQr: true },
    }) ?? defaultDisplay;
  }

  async setDisplay(field: keyof DisplaySettings, visible: boolean): Promise<DisplaySettings> {
    const change = { [field]: visible };
    return this.prisma.displaySettings.upsert({
      where: { id: displayId },
      update: change,
      create: { id: displayId, ...defaultDisplay, ...change },
      select: { showRanking: true, showQr: true },
    });
  }

  async rankedCandidates(stage = false): Promise<RankedCandidate[]> {
    const candidates = await this.prisma.candidate.findMany({
      where: stage ? { votes: { some: {} } } : undefined,
      take: stage ? 5 : undefined,
      orderBy: stage ? [{ votes: { _count: 'desc' } }, ...alphabetical] : alphabetical,
      select: { ...candidateFields, _count: { select: { votes: true } } },
    });
    return candidates.map(({ _count, ...candidate }) => ({ ...candidate, votes: _count.votes }));
  }

  async listVoters(candidateId: string): Promise<TelegramVoter[]> {
    await this.getCandidate(candidateId);
    const votes = await this.prisma.vote.findMany({
      where: { candidateId },
      orderBy: [{ createdAt: 'desc' }, { telegramId: 'asc' }],
      select: { telegramId: true, firstName: true, lastName: true, username: true, createdAt: true },
    });
    return votes.map(({ telegramId, createdAt, ...voter }) => ({
      ...voter,
      telegramId: telegramId.toString(),
      votedAt: createdAt.toISOString(),
    }));
  }

  async miniApp({ telegramId, invitedCandidateId }: TelegramIdentity): Promise<MiniAppSnapshot> {
    const [candidates, vote] = await Promise.all([
      this.prisma.candidate.findMany({ select: candidateFields, orderBy: alphabetical }),
      this.prisma.vote.findUnique({ where: { telegramId }, select: { candidateId: true } }),
    ]);
    return {
      candidates,
      votedForId: vote?.candidateId ?? null,
      invitedCandidateId: candidates.some(candidate => candidate.id === invitedCandidateId)
        ? invitedCandidateId
        : null,
    };
  }

  async castVote(
    { telegramId, username, firstName, lastName }: TelegramIdentity,
    candidateId: string,
  ): Promise<boolean> {
    try {
      await this.prisma.vote.create({
        data: { telegramId, candidateId, username, firstName, lastName },
      });
      return true;
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError)) throw error;
      if (error.code === 'P2003') throw new NotFoundException('Participant not found');
      if (error.code !== 'P2002') throw error;

      const original = await this.prisma.vote.findUnique({ where: { telegramId }, select: { candidateId: true } });
      if (original?.candidateId === candidateId) return false;
      throw new ConflictException('This Telegram account has already voted');
    }
  }
}
