import { describe, expect, it } from 'vitest';
import { toNum } from '../src/format';

describe('入力欄の文字を数にする', () => {
  it('空欄は0ではなく「数がない」(NaN)', () => {
    expect(toNum('')).toBeNaN();
    expect(toNum('  ')).toBeNaN();
  });
  it('ふつうの数・小数・マイナス', () => {
    expect(toNum('1')).toBe(1);
    expect(toNum('3.15')).toBe(3.15);
    expect(toNum('-15')).toBe(-15);
  });
  it('カンマ・全角の数字や記号も受け付ける', () => {
    expect(toNum('10,000')).toBe(10000);
    expect(toNum('１２３')).toBe(123);
    expect(toNum('３．１５')).toBe(3.15);
    expect(toNum('−５')).toBe(-5);
  });
});
