// 年度版の前提数値(CLAUDE.md 11章)。毎年1月に新しい年度版を追加する。
import a2026 from '../../assumptions/2026.json';

export type Edition = typeof a2026;

export const EDITIONS: Edition[] = [a2026];
export const CURRENT_EDITION: Edition = EDITIONS[EDITIONS.length - 1];
