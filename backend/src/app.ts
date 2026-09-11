import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';
import {
  Catch,
  Controller,
  Get,
  Inject,
  Module,
  HttpException,
  type ExceptionFilter,
  type ArgumentsHost,
} from '@nestjs/common';
import { z, ZodError } from 'zod';
import type { Response } from 'express';
import { AppController } from './controller.js';
import { AppService } from './service.js';
import { Database } from './database.js';
import { AuthGuard } from './auth.js';
import { openApiDocument } from '@ein/contracts';

@Catch()
class Errors implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const status =
      error instanceof ZodError ? 400 : error instanceof HttpException ? error.getStatus() : 500;
    if (status === 500) console.error(error);
    res.status(status).json({
      statusCode: status,
      message:
        error instanceof ZodError
          ? 'Invalid request: ' +
            error.issues.map((i) => i.path.join('.') + ': ' + i.message).join('; ')
          : error instanceof HttpException
            ? error.message
            : 'An unexpected error occurred. Please try again.',
    });
  }
}
@Controller()
class HealthController {
  constructor(@Inject(Database) private db: Database) {}
  @Get('health') async health() {
    await this.db.$queryRaw`SELECT 1`;
    return { status: 'ok' };
  }
  @Get('api/v1/openapi.json') openapi() {
    return openApiDocument();
  }
}
@Module({
  controllers: [AppController, HealthController],
  providers: [Database, AppService, AuthGuard],
})
class AppModule {}
export async function createApplication() {
  z.object({
    DATABASE_URL: z.string().url(),
    CLERK_SECRET_KEY: z.string().min(1),
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().regex(/^pk_(test|live)_\S+$/),
    CLERK_AUTHORIZED_PARTIES: z.string().min(1),
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  }).parse(process.env);
  const app = await NestFactory.create(AppModule, { logger: false });
  app.useGlobalFilters(new Errors());
  app.enableShutdownHooks();
  SwaggerModule.setup('docs', app, openApiDocument() as unknown as OpenAPIObject, {
    customSiteTitle: 'Einbürgerungstest API',
    swaggerOptions: { persistAuthorization: false },
    raw: false,
  });
  return app;
}
