import { Injectable, NotFoundException } from '@nestjs/common';

import type { Candidate, DisplaySettings, MiniAppSnapshot, RankedCandidate, RankingLimit, TelegramVoter } from '../../../shared/types';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import type { TelegramIdentity } from '../telegram/telegram.service';
import type { CreateCandidateDto } from './poll.dto';

const displayId = 1;
const defaultDisplay: DisplaySettings = { showRanking: true, showQr: true, rankingLimit: 5 };
const displayFields = { showRanking: true, showQr: true, rankingLimit: true } as const;
const activeCandidate = { deletedAt: null };
const candidateFields = { id: true, inviteId: true, firstName: true, lastName: true } as const;
const alphabetical: Prisma.CandidateOrderByWithRelationInput[] = [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }];

@Injectable()
export class PollService {
  constructor(private readonly prisma: PrismaService) {}

  async getCandidate(id: string): Promise<Candidate> {
    const candidate = await this.prisma.candidate.findUnique({
      where: { id, ...activeCandidate },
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
      return await this.prisma.candidate.update({ where: { id, ...activeCandidate }, data, select: candidateFields });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundException('Participant not found');
      }
      throw error;
    }
  }

  async removeCandidate(id: string): Promise<boolean> {
    const { count } = await this.prisma.candidate.updateMany({
      where: { id, ...activeCandidate },
      data: { deletedAt: new Date() },
    });
    return count > 0;
  }

  async getDisplay(): Promise<DisplaySettings> {
    const display = await this.prisma.displaySettings.findUnique({
      where: { id: displayId },
      select: displayFields,
    });
    return display ? { ...display, rankingLimit: display.rankingLimit === 3 ? 3 : 5 } : defaultDisplay;
  }

  async setDisplay(change: Partial<DisplaySettings>): Promise<DisplaySettings> {
    const display = await this.prisma.displaySettings.upsert({
      where: { id: displayId },
      update: change,
      create: { id: displayId, ...defaultDisplay, ...change },
      select: displayFields,
    });
    return { ...display, rankingLimit: display.rankingLimit === 3 ? 3 : 5 };
  }

  async rankedCandidates(limit?: RankingLimit): Promise<RankedCandidate[]> {
    const candidates = await this.prisma.candidate.findMany({
      where: { ...activeCandidate, ...(limit ? { votes: { some: {} } } : {}) },
      take: limit,
      orderBy: limit ? [{ votes: { _count: 'desc' } }, ...alphabetical] : alphabetical,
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

  async miniApp({ telegramId, startParam }: TelegramIdentity): Promise<MiniAppSnapshot> {
    const [candidates, vote] = await Promise.all([
      this.prisma.candidate.findMany({ where: activeCandidate, select: candidateFields, orderBy: alphabetical }),
      this.prisma.vote.findUnique({ where: { telegramId }, select: { candidateId: true } }),
    ]);
    const invited = candidates.find(candidate =>
      String(candidate.inviteId) === startParam || `guest_${candidate.id}` === startParam);
    return {
      candidates,
      votedForId: vote?.candidateId ?? null,
      invitedCandidateId: invited?.id ?? null,
    };
  }

  async castVote(
    { telegramId, username, firstName, lastName }: TelegramIdentity,
    candidateId: string,
  ): Promise<boolean> {
    return this.prisma.$transaction(async tx => {
      // Hold the candidate row until the vote is saved so removal and voting cannot overlap.
      const [candidate] = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM "christmas_vote"."candidates"
        WHERE id = ${candidateId}::uuid AND deleted_at IS NULL
        FOR SHARE
      `;
      if (!candidate) {
        const original = await tx.vote.findUnique({ where: { telegramId }, select: { candidateId: true } });
        if (original?.candidateId === candidateId) return false;
        throw new NotFoundException('Participant not found');
      }

      const changed = await tx.$executeRaw`
        INSERT INTO "christmas_vote"."votes" AS vote
          (telegram_id, candidate_id, first_name, last_name, username)
        VALUES (${telegramId}, ${candidateId}::uuid, ${firstName}, ${lastName}, ${username})
        ON CONFLICT (telegram_id) DO UPDATE SET
          candidate_id = EXCLUDED.candidate_id,
          first_name = EXCLUDED.first_name,
          last_name = EXCLUDED.last_name,
          username = EXCLUDED.username,
          created_at = EXCLUDED.created_at
        WHERE vote.candidate_id IS DISTINCT FROM EXCLUDED.candidate_id
      `;
      return changed > 0;
    });
  }
}
