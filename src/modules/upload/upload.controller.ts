import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UploadService } from './upload.service';
import { InitiateUploadDto, RecordChunkDto } from './dto/upload.dto';
import { JwtAccessGuard } from '../auth/guard/jwt-access.guard';
import { CurrentUser } from '~app/core/decorators/current-user.decorators';
import type { AuthenticatedUser } from '../auth/interface/auth.interface';
import type {
  InitiateUploadResult,
  FindPresignedUrlForChunkResult,
  RecordChunkSuccessResult,
  GetUploadStatusResult,
  CompleteUploadResult,
  AbortUploadResult,
} from './interface/upload.interface';

@Controller('uploads')
@UseGuards(JwtAccessGuard)
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  @Post('initiate/:videoId')
  async initiate(
    @Param('videoId') videoId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() initiateUploadDto: InitiateUploadDto,
  ): Promise<InitiateUploadResult> {
    return this.uploadService.initiateUpload(
      videoId,
      user.sub,
      user.channelId,
      initiateUploadDto,
    );
  }

  @Get('presigned-url/:uploadId')
  async getPresignedUrl(
    @CurrentUser() user: AuthenticatedUser,
    @Param('uploadId') uploadId: string,
    @Query('chunkNumber', ParseIntPipe) chunkNumber: number,
  ): Promise<FindPresignedUrlForChunkResult> {
    return this.uploadService.findPresignedUrlForChunk(
      user.sub,
      uploadId,
      chunkNumber,
    );
  }

  @Patch('chunks/:uploadId')
  async recordChunk(
    @CurrentUser() user: AuthenticatedUser,
    @Param('uploadId') uploadId: string,
    @Query('chunkNumber', ParseIntPipe) chunkNumber: number,
    @Body() recordChunkDto: RecordChunkDto,
  ): Promise<RecordChunkSuccessResult> {
    return this.uploadService.recordChunkSuccess(
      user.sub,
      uploadId,
      chunkNumber,
      recordChunkDto,
    );
  }

  @Get('status/:uploadId')
  async getStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('uploadId') uploadId: string,
  ): Promise<GetUploadStatusResult> {
    return this.uploadService.getUploadStatus(user.sub, uploadId);
  }

  @Post('complete/:uploadId')
  async complete(
    @CurrentUser() user: AuthenticatedUser,
    @Param('uploadId') uploadId: string,
  ): Promise<CompleteUploadResult> {
    return this.uploadService.completeUpload(
      user.sub,
      user.channelId,
      uploadId,
    );
  }

  @Delete('abort/:uploadId')
  async abort(
    @CurrentUser() user: AuthenticatedUser,
    @Param('uploadId') uploadId: string,
  ): Promise<AbortUploadResult> {
    return this.uploadService.abortUpload(user.sub, user.channelId, uploadId);
  }
}
