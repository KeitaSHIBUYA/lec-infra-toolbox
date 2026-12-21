// Cron シミュレーターユーティリティ

import { CronExpressionParser } from "cron-parser";
import cronstrue from "cronstrue/i18n";

export type CronTimeZone = "Asia/Tokyo" | "UTC";

export const DEFAULT_CRON_EXPRESSION = "0 9 * * *";
export const DEFAULT_CRON_TIMEZONE: CronTimeZone = "Asia/Tokyo";

type CronstrueToString = typeof cronstrue.toString;
type CronstrueModule = {
  toString?: CronstrueToString;
  default?: { toString?: CronstrueToString };
};

/**
 * Vite 8 (Rolldown) の CJS/ESM interop で default import が module.exports オブジェクトの
 * まま渡されるケースにも対応して cronstrue.toString を解決する
 */
function getCronstrueToString(): CronstrueToString {
  const mod = cronstrue as unknown as CronstrueModule;
  if (
    typeof mod.toString === "function" &&
    mod.toString !== Object.prototype.toString
  ) {
    return mod.toString.bind(mod);
  }
  if (
    mod.default &&
    typeof mod.default.toString === "function" &&
    mod.default.toString !== Object.prototype.toString
  ) {
    return mod.default.toString.bind(mod.default);
  }
  throw new Error("cronstrue.toString is not available");
}

export interface CronParseResult {
  description: string;
  descriptionEn: string;
  nextRuns: Date[];
  error: null;
}

export interface CronParseError {
  description: null;
  descriptionEn: null;
  nextRuns: null;
  error: string;
}

export type CronResult = CronParseResult | CronParseError;

const DOW_NAMES = ["日", "月", "火", "水", "木", "金", "土"] as const;

const DOW_ALIAS: Record<string, string> = {
  SUN: "0",
  MON: "1",
  TUE: "2",
  WED: "3",
  THU: "4",
  FRI: "5",
  SAT: "6",
};

const MONTH_ALIAS: Record<string, string> = {
  JAN: "1",
  FEB: "2",
  MAR: "3",
  APR: "4",
  MAY: "5",
  JUN: "6",
  JUL: "7",
  AUG: "8",
  SEP: "9",
  OCT: "10",
  NOV: "11",
  DEC: "12",
};

const pad2 = (n: number): string => String(n).padStart(2, "0");

const isPlainInt = (s: string): boolean => /^\d+$/.test(s);

const matchStep = (s: string): number | null => {
  const m = /^\*\/(\d+)$/.exec(s);
  return m ? Number(m[1]) : null;
};

const matchRange = (s: string): [number, number] | null => {
  const m = /^(\d+)-(\d+)$/.exec(s);
  return m ? [Number(m[1]), Number(m[2])] : null;
};

const matchList = (s: string): number[] | null => {
  if (!/^\d+(,\d+)+$/.test(s)) return null;
  return s.split(",").map(Number);
};

function replaceAliases(field: string, aliases: Record<string, string>): string {
  return field.replace(/[A-Za-z]{3}/g, (token) => {
    const upper = token.toUpperCase();
    return aliases[upper] ?? token;
  });
}

function normalizeDowNumber(n: number): number {
  return n === 7 ? 0 : n;
}

function formatDowJa(rawDow: string): string | null {
  if (rawDow === "*") return "";
  const dow = replaceAliases(rawDow, DOW_ALIAS);

  if (isPlainInt(dow)) {
    const d = normalizeDowNumber(Number(dow));
    if (d < 0 || d > 6) return null;
    return `毎週${DOW_NAMES[d]}曜`;
  }

  const range = matchRange(dow);
  if (range) {
    const [start, end] = range;
    if (start === 1 && end === 5) return "平日（月〜金）";
    if ((start === 6 && end === 7) || (start === 0 && end === 6)) {
      return start === 0 && end === 6 ? "" : "土日（土・日）";
    }
    const s = normalizeDowNumber(start);
    const e = normalizeDowNumber(end);
    if (s < 0 || s > 6 || e < 0 || e > 6) return null;
    return `毎週${DOW_NAMES[s]}〜${DOW_NAMES[e]}曜`;
  }

  const list = matchList(dow);
  if (list) {
    const normalized = Array.from(new Set(list.map(normalizeDowNumber)));
    if (normalized.some((d) => d < 0 || d > 6)) return null;
    const sorted = [...normalized].sort((a, b) => a - b);
    if (sorted.length === 5 && sorted.join(",") === "1,2,3,4,5") {
      return "平日（月〜金）";
    }
    if (sorted.length === 2 && sorted[0] === 0 && sorted[1] === 6) {
      return "土日（土・日）";
    }
    return `毎週${normalized.map((d) => DOW_NAMES[d]).join("・")}曜`;
  }

  return null;
}

function formatMonthJa(rawMon: string): string | null {
  if (rawMon === "*") return "";
  const mon = replaceAliases(rawMon, MONTH_ALIAS);

  if (isPlainInt(mon)) return `${Number(mon)} 月`;
  const step = matchStep(mon);
  if (step !== null) return `${step} か月ごと`;
  const range = matchRange(mon);
  if (range) return `${range[0]}〜${range[1]} 月`;
  const list = matchList(mon);
  if (list) return `${list.join("・")} 月`;
  return null;
}

function formatDomJa(rawDom: string): string | null {
  if (rawDom === "*") return "";
  if (isPlainInt(rawDom)) return `${Number(rawDom)} 日`;
  const step = matchStep(rawDom);
  if (step !== null) return `${step} 日ごと`;
  const range = matchRange(rawDom);
  if (range) return `${range[0]}〜${range[1]} 日`;
  const list = matchList(rawDom);
  if (list) return `${list.join("・")} 日`;
  return null;
}

function formatNaturalJa(expression: string): string | null {
  const parts = expression.trim().split(/\s+/);
  if (parts.length !== 5) return null;
  if (parts.some((p) => /[?LW#]/.test(p))) return null;

  const [min, hour, dom, mon, dow] = parts;

  // dom と dow の同時指定は標準 Cron で OR 条件になるためフォールバックに任せる
  if (dom !== "*" && dow !== "*") return null;

  const dowJa = formatDowJa(dow);
  const monJa = formatMonthJa(mon);
  const domJa = formatDomJa(dom);
  if (dowJa === null || monJa === null || domJa === null) return null;

  const monStep = matchStep(replaceAliases(mon, MONTH_ALIAS));
  const domStep = matchStep(dom);

  let datePrefix = "";
  if (domJa === "" && monJa === "" && dowJa === "") {
    datePrefix = "";
  } else if (domJa === "" && monJa === "" && dowJa !== "") {
    datePrefix = dowJa;
  } else if (domJa !== "" && monJa === "" && dowJa === "") {
    datePrefix = domStep !== null ? domJa : `毎月 ${domJa}`;
  } else if (domJa !== "" && monJa !== "" && dowJa === "") {
    datePrefix =
      monStep !== null ? `${monJa}の ${domJa}` : `毎年 ${monJa} ${domJa}`;
  } else if (domJa === "" && monJa !== "" && dowJa === "") {
    datePrefix = monStep !== null ? monJa : `${monJa}の毎日`;
  } else if (domJa === "" && monJa !== "" && dowJa !== "") {
    datePrefix = `${monJa}の${dowJa}`;
  }

  const minStep = matchStep(min);
  const hourStep = matchStep(hour);
  const hourRange = matchRange(hour);
  const hourList = matchList(hour);
  const minList = matchList(min);

  // 1. 毎分
  if (min === "*" && hour === "*") {
    return datePrefix ? `${datePrefix}、毎分実行` : "毎分実行";
  }

  // 2. N 分ごと
  if (minStep !== null && hour === "*") {
    return datePrefix
      ? `${datePrefix}、${minStep} 分ごとに実行`
      : `${minStep} 分ごとに実行`;
  }

  // 3. 毎時 M 分
  if (isPlainInt(min) && hour === "*") {
    const m = Number(min);
    return datePrefix
      ? `${datePrefix}、毎時 ${m} 分に実行`
      : `毎時 ${m} 分に実行`;
  }

  // 4. 毎時 M1・M2 分
  if (minList !== null && hour === "*") {
    const mins = minList.join("・");
    return datePrefix
      ? `${datePrefix}、毎時 ${mins} 分に実行`
      : `毎時 ${mins} 分に実行`;
  }

  // 5. N 時間ごと
  if (isPlainInt(min) && hourStep !== null) {
    const m = Number(min);
    const timeStr =
      m === 0
        ? `${hourStep} 時間ごとに実行`
        : `${hourStep} 時間ごと（${m} 分）に実行`;
    return datePrefix ? `${datePrefix}、${timeStr}` : timeStr;
  }

  // 6. 指定時刻 HH:MM
  if (isPlainInt(min) && isPlainInt(hour)) {
    const hhmm = `${pad2(Number(hour))}:${pad2(Number(min))}`;
    return datePrefix ? `${datePrefix}の ${hhmm} に実行` : `毎日 ${hhmm} に実行`;
  }

  // 7. 複数の指定時刻 HH:MM・HH:MM
  if (isPlainInt(min) && hourList !== null) {
    const m = pad2(Number(min));
    const times = hourList.map((h) => `${pad2(h)}:${m}`).join("・");
    return datePrefix
      ? `${datePrefix}の ${times} に実行`
      : `毎日 ${times} に実行`;
  }

  // 8. 時間帯レンジ × 毎時 M 分
  if (isPlainInt(min) && hourRange !== null) {
    const m = Number(min);
    const timeStr = `${hourRange[0]}〜${hourRange[1]} 時の毎時 ${m} 分に実行`;
    return datePrefix ? `${datePrefix}、${timeStr}` : `毎日 ${timeStr}`;
  }

  // 9. 時間帯レンジ × N 分ごと
  if (minStep !== null && hourRange !== null) {
    const timeStr = `${hourRange[0]}〜${hourRange[1]} 時台、${minStep} 分ごとに実行`;
    return datePrefix ? `${datePrefix}の ${timeStr}` : `毎日 ${timeStr}`;
  }

  return null;
}

function cleanupCronstrueJa(raw: string): string {
  return raw
    .replace(/次において実施\s*/g, "")
    .replace(/\s*から\s*/g, "〜")
    .replace(/\s*まで/g, "")
    .trim();
}

/**
 * Cron 式を自然な日本語で説明
 * @param expression Cron 式
 * @returns 日本語での説明
 * @throws 無効な Cron 式の場合
 */
export function describeCron(expression: string): string {
  const toStringFn = getCronstrueToString();
  const fallback = toStringFn(expression, {
    locale: "ja",
    use24HourTimeFormat: true,
  });
  return formatNaturalJa(expression) ?? cleanupCronstrueJa(fallback);
}

/**
 * Cron 式を英語で簡潔に説明（24時間表記）
 * @param expression Cron 式
 * @returns 英語での説明
 */
export function describeCronEn(expression: string): string {
  const toStringFn = getCronstrueToString();
  return toStringFn(expression, {
    locale: "en",
    use24HourTimeFormat: true,
    verbose: true,
  });
}

/**
 * Cron 式から次回実行予定を計算
 * @param expression Cron 式
 * @param count 取得する回数
 * @param baseDate 基準日時（デフォルトは現在時刻）
 * @param timeZone 解釈するタイムゾーン（省略時は実行環境のローカルタイムゾーン）
 * @returns 次回実行予定の Date 配列
 * @throws 無効な Cron 式の場合
 */
export function getNextRuns(
  expression: string,
  count: number = 5,
  baseDate?: Date,
  timeZone?: CronTimeZone,
): Date[] {
  const options: { currentDate?: Date; tz?: string } = {};
  if (baseDate) options.currentDate = baseDate;
  if (timeZone) options.tz = timeZone;
  const interval = CronExpressionParser.parse(expression, options);

  const runs: Date[] = [];
  for (let i = 0; i < count; i++) {
    runs.push(interval.next().toDate());
  }
  return runs;
}

/**
 * Cron 式を解析して結果を返す
 * @param expression Cron 式
 * @param count 次回実行予定の取得数
 * @param baseDate 基準日時
 * @param timeZone 解釈するタイムゾーン
 * @returns 解析結果またはエラー
 */
export function parseCron(
  expression: string,
  count: number = 5,
  baseDate?: Date,
  timeZone?: CronTimeZone,
): CronResult {
  if (!expression || expression.trim() === "") {
    return {
      description: null,
      descriptionEn: null,
      nextRuns: null,
      error: "Cron 式を入力してください",
    };
  }

  try {
    const description = describeCron(expression);
    let descriptionEn = "";
    try {
      descriptionEn = describeCronEn(expression);
    } catch {
      descriptionEn = "";
    }
    const nextRuns = getNextRuns(expression, count, baseDate, timeZone);

    return {
      description,
      descriptionEn,
      nextRuns,
      error: null,
    };
  } catch {
    return {
      description: null,
      descriptionEn: null,
      nextRuns: null,
      error: "Cron 式の形式が正しくありません",
    };
  }
}

/**
 * Cron 式が有効かどうかを検証
 * @param expression Cron 式
 * @returns 有効な場合 true
 */
export function isValidCronExpression(expression: string): boolean {
  if (!expression || expression.trim() === "") {
    return false;
  }

  // 基本的な形式チェック（5つまたは6つのフィールド）
  const fields = expression.trim().split(/\s+/);
  if (fields.length < 5 || fields.length > 6) {
    return false;
  }

  try {
    CronExpressionParser.parse(expression);
    return true;
  } catch {
    return false;
  }
}

/**
 * Date を日本語フォーマットの文字列に変換
 * @param date Date オブジェクト
 * @returns フォーマットされた文字列
 */
export function formatDateJa(date: Date): string {
  return date.toLocaleString("ja-JP", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
  });
}

/**
 * Date を指定タイムゾーン（Asia/Tokyo または UTC）の日本語フォーマット文字列に変換
 */
export function formatDateInTimeZone(
  date: Date,
  timeZone: CronTimeZone,
): string {
  return date.toLocaleString("ja-JP", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
    hour12: false,
  });
}

/**
 * 共有用クエリ文字列を生成（例: ?expr=0+9+*+*+*&tz=Asia%2FTokyo）
 */
export function buildCronShareSearch(
  expression: string,
  timeZone: CronTimeZone,
): string {
  const params = new URLSearchParams({
    expr: expression.trim(),
    tz: timeZone,
  });
  return `?${params.toString()}`;
}

/**
 * URL クエリ文字列から Cron 式とタイムゾーンを復元
 */
export function parseCronShareSearch(search: string): {
  expression: string;
  timeZone: CronTimeZone;
} {
  const params = new URLSearchParams(search);
  const rawExpr = params.get("expr")?.trim();
  const rawTz = params.get("tz");

  const timeZone: CronTimeZone =
    rawTz === "UTC" || rawTz === "Asia/Tokyo" ? rawTz : DEFAULT_CRON_TIMEZONE;

  return {
    expression: rawExpr && rawExpr.length > 0 ? rawExpr : DEFAULT_CRON_EXPRESSION,
    timeZone,
  };
}
