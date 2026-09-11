import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  states,
  profileInput,
  sessionInput,
  sessionPatch,
  attemptInput,
  examAnswerInput,
} from '@ein/contracts';
import { AuthGuard, type AuthRequest } from './auth.js';
import { AppService } from './service.js';

@Controller('api/v1')
@UseGuards(AuthGuard)
export class AppController {
  constructor(@Inject(AppService) private app: AppService) {}
  @Get('states') states() {
    return states;
  }
  @Get('me') me(@Req() r: AuthRequest) {
    return this.app.profile(r.userId);
  }
  @Patch('me') update(@Req() r: AuthRequest, @Body() b: unknown) {
    return this.app.updateProfile(r.userId, profileInput.parse(b));
  }
  @Get('questions') questions(@Req() r: AuthRequest, @Query() q: unknown) {
    return this.app.listQuestions(r.userId, sessionInput.parse(q));
  }
  @Put('stars/:id') star(@Req() r: AuthRequest, @Param('id') id: string) {
    return this.app.star(r.userId, id, true);
  }
  @Delete('stars/:id') unstar(@Req() r: AuthRequest, @Param('id') id: string) {
    return this.app.star(r.userId, id, false);
  }
  @Post('learning-sessions') createSession(@Req() r: AuthRequest, @Body() b: unknown) {
    return this.app.newSession(r.userId, sessionInput.parse(b));
  }
  @Get('learning-sessions') session(@Req() r: AuthRequest) {
    return this.app.getSession(r.userId);
  }
  @Get('learning-sessions/:id') getSession(@Req() r: AuthRequest, @Param('id') id: string) {
    return this.app.getSession(r.userId, id);
  }
  @Patch('learning-sessions/:id') patchSession(
    @Req() r: AuthRequest,
    @Param('id') id: string,
    @Body() b: unknown,
  ) {
    return this.app.patchSession(r.userId, id, sessionPatch.parse(b));
  }
  @Post('learning-attempts') check(@Req() r: AuthRequest, @Body() b: unknown) {
    return this.app.check(r.userId, attemptInput.parse(b));
  }
  @Get('progress') progress(@Req() r: AuthRequest) {
    return this.app.progress(r.userId);
  }
  @Post('exams') createExam(@Req() r: AuthRequest) {
    return this.app.newExam(r.userId);
  }
  @Get('exams') history(@Req() r: AuthRequest) {
    return this.app.history(r.userId);
  }
  @Get('exams/:id') exam(@Req() r: AuthRequest, @Param('id') id: string) {
    return this.app.exam(r.userId, id);
  }
  @Put('exams/:id/answers/:questionId') answer(
    @Req() r: AuthRequest,
    @Param('id') id: string,
    @Param('questionId') q: string,
    @Body() b: unknown,
  ) {
    return this.app.answer(r.userId, id, q, examAnswerInput.parse(b));
  }
  @Post('exams/:id/submit') submit(@Req() r: AuthRequest, @Param('id') id: string) {
    return this.app.exam(r.userId, id, true);
  }
  @Get('exams/:id/results') results(@Req() r: AuthRequest, @Param('id') id: string) {
    return this.app.exam(r.userId, id, false, true);
  }
}
