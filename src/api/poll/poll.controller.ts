import {
  Body, Controller, Delete, Get, Headers, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, Res, StreamableFile,
} from '@nestjs/common';
import type { Response } from 'express';

import type { StageSnapshot } from '../../../shared/types';
import { Authorization } from '../../common/decorators/authorization.decorator';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { TelegramService } from '../telegram/telegram.service';
import { CastVoteDto, CreateCandidateDto, UpdateDisplayDto, UpdateRankingLimitDto } from './poll.dto';
import { PollService } from './poll.service';
import { renderStory } from './story-image';

@Controller()
export class PollController {
  constructor(
    private readonly poll: PollService,
    private readonly telegram: TelegramService,
    private readonly realtime: RealtimeGateway,
  ) {}

  @Get('stage')
  async stage(): Promise<StageSnapshot> {
    const settings = await this.poll.getDisplay();
    return {
      ...settings,
      joinUrl: settings.showQr ? this.telegram.joinUrl : null,
      top: settings.showRanking ? await this.poll.rankedCandidates(settings.rankingLimit) : [],
    };
  }

  @Get('telegram/link')
  joinLink() {
    return { url: this.telegram.joinUrl };
  }

  @Get('miniapp')
  miniApp(@Headers('x-telegram-init-data') initData: string | undefined) {
    return this.poll.miniApp(this.telegram.authenticate(initData));
  }

  @Post('miniapp/vote')
  @HttpCode(200)
  async vote(@Headers('x-telegram-init-data') initData: string | undefined, @Body() vote: CastVoteDto) {
    const accepted = await this.poll.castVote(this.telegram.authenticate(initData), vote.candidateId);
    if (accepted) this.realtime.notifyPollUpdated();
    return { votedForId: vote.candidateId };
  }

  @Get('candidates/:id/invitation')
  async invitation(@Param('id', ParseUUIDPipe) id: string) {
    const candidate = await this.poll.getCandidate(id);
    return { url: this.telegram.invitationUrl(candidate.inviteId) };
  }

  @Get('candidates/:id/story.png')
  async story(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('download') download: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    const candidate = await this.poll.getCandidate(id);
    const png = await renderStory(candidate, this.telegram.invitationUrl(candidate.inviteId));
    response.setHeader('Access-Control-Allow-Origin', 'https://web.telegram.org');
    response.setHeader('Cache-Control', 'no-cache');
    return new StreamableFile(png, {
      type: 'image/png',
      disposition: download === '1' ? 'attachment; filename="rizdvianyi-obraz.png"' : 'inline',
    });
  }

  @Authorization()
  @Get('admin/candidates')
  listCandidates() {
    return this.poll.rankedCandidates();
  }

  @Authorization()
  @Post('admin/candidates')
  async addCandidate(@Body() candidate: CreateCandidateDto) {
    const added = await this.poll.addCandidate(candidate);
    this.realtime.notifyPollUpdated();
    return added;
  }

  @Authorization()
  @Patch('admin/candidates/:id')
  async renameCandidate(@Param('id', ParseUUIDPipe) id: string, @Body() names: CreateCandidateDto) {
    const candidate = await this.poll.renameCandidate(id, names);
    this.realtime.notifyPollUpdated();
    return candidate;
  }

  @Authorization()
  @Delete('admin/candidates/:id')
  @HttpCode(204)
  async removeCandidate(@Param('id', ParseUUIDPipe) id: string) {
    if (await this.poll.removeCandidate(id)) this.realtime.notifyPollUpdated();
  }

  @Authorization()
  @Get('admin/candidates/:id/voters')
  listVoters(@Param('id', ParseUUIDPipe) id: string) {
    return this.poll.listVoters(id);
  }

  @Authorization()
  @Get('admin/display')
  getDisplay() {
    return this.poll.getDisplay();
  }

  @Authorization()
  @Patch('admin/display')
  async setDisplay(@Body() settings: UpdateDisplayDto) {
    const display = await this.poll.setDisplay({ [settings.field]: settings.visible });
    this.realtime.notifyPollUpdated();
    return display;
  }

  @Authorization()
  @Patch('admin/display/ranking-limit')
  async setRankingLimit(@Body() { rankingLimit }: UpdateRankingLimitDto) {
    const display = await this.poll.setDisplay({ rankingLimit });
    this.realtime.notifyPollUpdated();
    return display;
  }
}
