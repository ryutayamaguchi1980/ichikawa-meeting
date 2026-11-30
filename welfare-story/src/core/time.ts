// ゲーム内時間（分単位、0:00 からの経過分）
// ※ 数値はゲーム用の仮設定です。

export const DAY_START = 9 * 60; // 9:00
export const DAY_END = 18 * 60; // 18:00
export const LUNCH_LEN = 60; // 休憩60分
export const LUNCH_FROM = 11 * 60 + 30; // 11:30 から休憩可能
export const LUNCH_DEADLINE = 14 * 60; // 14:00 までに休憩を取らないと先輩から声がかかる
export const ADMIN_LEN = 60; // 事務処理60分
export const LAST_DAY = 5;

export const DAY_NAMES = ['', '月曜', '火曜', '水曜', '木曜', '金曜'];

export function dayLabel(week: number, day: number): string {
  return `${week}週目 ${DAY_NAMES[day] ?? ''}`;
}

export function fmtTime(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}:${String(m).padStart(2, '0')}`;
}

export function fmtDuration(min: number): string {
  if (min < 60) return `${min}分`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}時間${m}分` : `${h}時間`;
}
