import { describe, it, expect } from 'vitest';
import { safeHref, safeImageUrl } from '../safe-url.js';

describe('safeHref', () => {
  it('keeps relative and http(s) links', () => {
    expect(safeHref('/league/1')).toBe('/league/1');
    expect(safeHref('season/2?tab=teams')).toBe('season/2?tab=teams');
    expect(safeHref('#standings')).toBe('#standings');
    expect(safeHref('//example.com/x')).toBe('//example.com/x');
    expect(safeHref('https://example.com')).toBe('https://example.com');
    expect(safeHref(' HTTP://example.com ')).toBe('HTTP://example.com');
  });

  it('drops script and other schemes, however they are spelled', () => {
    expect(safeHref('javascript:alert(1)')).toBeNull();
    expect(safeHref('JavaScript:alert(1)')).toBeNull();
    expect(safeHref(' javascript:alert(1)')).toBeNull();
    expect(safeHref('java\tscript:alert(1)')).toBeNull();
    expect(safeHref('java\nscript:alert(1)')).toBeNull();
    expect(safeHref('\u0001javascript:alert(1)')).toBeNull();
    expect(safeHref('vbscript:msgbox(1)')).toBeNull();
    expect(safeHref('data:text/html,<script>alert(1)</script>')).toBeNull();
  });

  it('gives null for no link', () => {
    expect(safeHref(null)).toBeNull();
    expect(safeHref(undefined)).toBeNull();
    expect(safeHref('   ')).toBeNull();
  });
});

describe('safeImageUrl', () => {
  it('keeps relative, http(s) and inline image addresses', () => {
    expect(safeImageUrl('logos/bears.png')).toBe('logos/bears.png');
    expect(safeImageUrl('https://example.com/a.svg')).toBe('https://example.com/a.svg');
    expect(safeImageUrl('data:image/png;base64,AAAA')).toBe('data:image/png;base64,AAAA');
  });

  it('drops other schemes and non-image data', () => {
    expect(safeImageUrl('javascript:alert(1)')).toBe('');
    expect(safeImageUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(safeImageUrl('file:///etc/passwd')).toBe('');
    expect(safeImageUrl(null)).toBe('');
  });
});
