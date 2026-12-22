import sharp from 'sharp';
import { toCoverImage } from './uploads.controller.js';

const photo = (width: number, height: number, format: 'jpeg' | 'png') =>
  sharp({ create: { width, height, channels: 3, background: '#c0392b' } })
    [format]()
    .toBuffer();

describe('toCoverImage', () => {
  it('turns a large photo into a WebP at most 1600 px wide, keeping its proportions', async () => {
    const cover = await toCoverImage(await photo(4000, 3000, 'jpeg'));
    expect(cover).toMatchObject({ width: 1600, height: 1200 });
    expect((await sharp(cover.data).metadata()).format).toBe('webp');
  });

  it('never enlarges a small image', async () => {
    const cover = await toCoverImage(await photo(800, 450, 'png'));
    expect(cover).toMatchObject({ width: 800, height: 450 });
  });

  it('turns a sideways phone photo upright', async () => {
    // Stored 1200×800 with EXIF orientation 6 ("rotate 90°"): it is really 800×1200.
    const sideways = await sharp(await photo(1200, 800, 'jpeg'))
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    expect(await toCoverImage(sideways)).toMatchObject({ width: 800, height: 1200 });
  });

  it('refuses content that is not an image', async () => {
    await expect(toCoverImage(Buffer.from('not an image'))).rejects.toThrow();
  });
});
