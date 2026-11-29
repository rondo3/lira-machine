import { describe, expect, it } from 'vitest';
import type { AppData, StoredReview } from '../src/data/storage';
import { emptyData, upsertReview } from '../src/data/storage';
import { isReviewSeason } from '../src/features/home/HomeScreen';

const review = (year: number, date = `${year}-01-15`, units = 100000): StoredReview => ({
  year, date, price: 3, sw10k: 24, units, swapTotal: 50000,
});

describe('点検の記録(毎日でもよい)', () => {
  it('同じ日は上書きし、別の日は残す。新しい日が上に来る', () => {
    let r = upsertReview([], review(2027, '2027-01-15'));
    r = upsertReview(r, review(2027, '2027-01-16'));
    r = upsertReview(r, review(2027, '2027-01-15', 120000));
    expect(r.map((x) => [x.date, x.units])).toEqual([
      ['2027-01-16', 100000],
      ['2027-01-15', 120000],
    ]);
  });
});

describe('点検の時期のお知らせ', () => {
  const data: AppData = emptyData();
  it('1月で、今年の点検がまだなら出す', () => {
    expect(isReviewSeason(data, new Date(2027, 0, 10), 13, false)).toBe(true);
  });
  it('1月以外・済んでいる・はじめたばかり・完成後は出さない', () => {
    expect(isReviewSeason(data, new Date(2027, 1, 10), 14, false)).toBe(false);
    expect(isReviewSeason({ ...data, reviews: [review(2027)] }, new Date(2027, 0, 10), 13, false)).toBe(false);
    expect(isReviewSeason(data, new Date(2026, 0, 10), 1, false)).toBe(false);
    expect(isReviewSeason(data, new Date(2036, 0, 10), 120, true)).toBe(false);
  });
});
