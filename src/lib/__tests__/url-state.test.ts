import { describe, expect, it } from 'vitest';
import { buildUrlSearch, parseUrlState } from '@/lib/url-state';

describe('url-state (P2 共有URL同期)', () => {
  it('場所・日付・シーン・夜間モードをクエリ文字列へ変換し、再パースで完全復元できること', () => {
    const search = buildUrlSearch({
      location: { name: '福岡市（福岡県）', latitude: 33.5902, longitude: 130.4017 },
      date: '2027-01-01',
      scene: 'night',
      nightMode: 'dark',
    });

    const parsed = parseUrlState(search);
    expect(parsed.location).toEqual({
      name: '福岡市（福岡県）',
      latitude: 33.5902,
      longitude: 130.4017,
    });
    expect(parsed.date).toBe('2027-01-01');
    expect(parsed.scene).toBe('night');
    expect(parsed.nightMode).toBe('dark');
  });

  it('不正なパラメータや未指定時は安全に null を返すこと', () => {
    const parsed = parseUrlState('?lat=999&lon=abc&date=invalid&scene=unknown&night=weird');
    expect(parsed.location).toBeNull();
    expect(parsed.date).toBeNull();
    expect(parsed.scene).toBeNull();
    expect(parsed.nightMode).toBeNull();
  });

  it('name 未指定でも lat/lon が有効なら座標名で復元できること', () => {
    const parsed = parseUrlState('?lat=35.6812&lon=139.7671&scene=portrait');
    expect(parsed.location).toEqual({
      name: '地点 (35.68, 139.77)',
      latitude: 35.6812,
      longitude: 139.7671,
    });
    expect(parsed.scene).toBe('portrait');
  });
});
