import { Body, Controller, Get, Post } from '@nestjs/common';
import {
  translateRequestSchema,
  type TranslateRequest,
} from './translation.schema.js';
import { TranslationService } from './translation.service.js';

// Signed-in admins only (the global guard of @nestjs/authentication), so nobody else can use up
// the DeepL quota.
@Controller('admin/translate')
export class TranslationController {
  constructor(private readonly translation: TranslationService) {}

  /** One language's text, translated into the other language. Nothing is saved. */
  @Post()
  translate(@Body({ schema: translateRequestSchema }) body: TranslateRequest) {
    return this.translation.translateText(body.from, body.text);
  }

  /** How much of the DeepL quota is used. */
  @Get('usage')
  usage() {
    return this.translation.usage();
  }
}
