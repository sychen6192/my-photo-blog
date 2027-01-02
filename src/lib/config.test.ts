import { describe, expect, it } from 'vitest';
import { cloudflareImages, originalImages } from './config.ts';

describe('image hosts', () => {
  it('asks Cloudflare for a resized copy', () => {
    const { url } = cloudflareImages('https://assets.test/');
    expect(url('izu/a b.jpg', { width: 800 })).toBe(
      'https://assets.test/cdn-cgi/image/width=800,quality=85,format=auto/izu/a%20b.jpg',
    );
    expect(url('izu/a.jpg', { width: 1200, format: 'jpeg' })).toBe(
      'https://assets.test/cdn-cgi/image/width=1200,quality=85,format=jpeg/izu/a.jpg',
    );
  });

  it('serves files as they are from a host that cannot resize', () => {
    expect(originalImages('https://files.test').url('izu/a b.jpg', { width: 800 })).toBe(
      'https://files.test/izu/a%20b.jpg',
    );
  });
});
