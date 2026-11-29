import { describe, expect, it } from 'vitest';
import type { AppData, StoredReview } from '../src/data/storage';
import { emptyData, upsertReview } from '../src/data/storage';
import { isReviewSeason } from '../src/features/home/HomeScreen';

const review = (year: number, decision: StoredReview['decision'] = 'continue'): StoredReview => ({
  year, date: `${year}-01-15`, decision, policy: 'calm', price: 3, sw10k: 24, units: 100000, swapTotal: 50000,
});

describe('点検の記録', () => {
  it('同じ年は上書きし、新しい年が上に来る', () => {
    let r = upsertReview([], review(2027));
    r = upsertReview(r, review(2028));
    r = upsertReview(r, review(2027, 'pause'));
    expect(r.map((x) => [x.year, x.decision])).toEqual([
      [2028, 'continue'],
      [2027, 'pause'],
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
