import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  BadRequestException,
  Controller,
  HttpCode,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import multer from 'multer';
import sharp from 'sharp';
import { UPLOADS_DIR } from '../paths.js';

const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
/** The original may be a large phone photo: what is stored is much smaller. */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
/** Wide enough for the article page on a large screen. */
const MAX_WIDTH = 1600;

/**
 * Turns an uploaded image into the stored cover: upright (the phone's EXIF orientation), at most
 * MAX_WIDTH wide, WebP. Throws for content that is not an image.
 */
export async function toCoverImage(input: Buffer) {
  const { data, info } = await sharp(input)
    .rotate()
    .resize({ width: MAX_WIDTH, withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

// Signed-in admins only (the global guard). Guards run before interceptors, so an anonymous
// upload is never read.
@Controller('admin/uploads')
export class UploadsController {
  /** Saves a cover image and returns what an article's `cover` needs. Too large: 413. */
  @Post()
  @HttpCode(201)
  @UseInterceptors(
    FileInterceptor('image', {
      // Kept in memory (at most MAX_UPLOAD_BYTES): only the converted image reaches the disk.
      storage: multer.memoryStorage(),
      limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
      fileFilter: (_request, file, done) => done(null, TYPES.has(file.mimetype)),
    }),
  )
  async upload(@UploadedFile() file: Express.Multer.File | undefined) {
    if (!file) throw new BadRequestException('Choose a JPG, PNG or WebP image');

    let cover: Awaited<ReturnType<typeof toCoverImage>>;
    try {
      cover = await toCoverImage(file.buffer);
    } catch {
      // The browser said "image", but the content isn't one.
      throw new BadRequestException('This file is not a valid image');
    }

    const name = `${randomUUID()}.webp`;
    await mkdir(UPLOADS_DIR, { recursive: true }); // a fresh install has no folder yet
    await writeFile(join(UPLOADS_DIR, name), cover.data);
    return { src: `/uploads/${name}`, width: cover.width, height: cover.height };
  }
}
