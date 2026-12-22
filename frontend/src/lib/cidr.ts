// CIDR / サブネット計算ユーティリティ

export type CidrMode = "standard" | "gcp";

export const GCP_VPC_RESERVED_IPS = 4;
export const GCP_VPC_MAX_PREFIX = 29;

export interface CidrCalculationResult {
  cidrNotation: string;
  networkAddress: string;
  broadcastAddress: string;
  subnetMask: string;
  hostRangeStart: string;
  hostRangeEnd: string;
  hostCount: number;
  totalIps: number;
  reservedCount: number;
  binaryNetmask: string;
  mode: CidrMode;
  gcpGatewayAddress?: string;
  gcpReservedLastAddress?: string;
  gcpUnsupported?: boolean;
}

export interface ParsedCidr {
  ip: string;
  cidr: number;
}

export type CidrOverlapRelation =
  | "identical"
  | "a-contains-b"
  | "b-contains-a"
  | "disjoint";

export interface CidrOverlapValidResult {
  valid: true;
  overlaps: boolean;
  relation: CidrOverlapRelation;
  rangeA: {
    cidrNotation: string;
    networkAddress: string;
    broadcastAddress: string;
  };
  rangeB: {
    cidrNotation: string;
    networkAddress: string;
    broadcastAddress: string;
  };
  error: null;
}

export interface CidrOverlapErrorResult {
  valid: false;
  overlaps: false;
  relation: null;
  rangeA: null;
  rangeB: null;
  error: string;
}

export type CidrOverlapResult = CidrOverlapValidResult | CidrOverlapErrorResult;

export interface SubnetSplitItem {
  index: number;
  cidrNotation: string;
  networkAddress: string;
  broadcastAddress: string;
  hostRangeStart: string;
  hostRangeEnd: string;
  hostCount: number;
  gcpUnsupported: boolean;
}

export interface BulkCidrEntry {
  id: string;
  lineNumber: number;
  label: string;
  raw: string;
  ip: string;
  cidr: number;
  cidrNotation: string;
  networkAddress: string;
  broadcastAddress: string;
  networkInt: number;
  broadcastInt: number;
  totalIps: number;
}

export interface BulkInvalidLine {
  lineNumber: number;
  raw: string;
}

export interface BulkCidrParseResult {
  entries: BulkCidrEntry[];
  invalidLines: BulkInvalidLine[];
}

export interface BulkCidrConflict {
  entryA: BulkCidrEntry;
  entryB: BulkCidrEntry;
  relation: Exclude<CidrOverlapRelation, "disjoint">;
}

export interface AvailableCidrBlock {
  cidrNotation: string;
  networkAddress: string;
  broadcastAddress: string;
  prefix: number;
  totalIps: number;
}

export interface AvailableRangesResult {
  status: "empty" | "ok" | "error";
  parent: {
    cidrNotation: string;
    networkAddress: string;
    broadcastAddress: string;
    totalIps: number;
  } | null;
  available: AvailableCidrBlock[];
  utilizedIps: number;
  totalIps: number;
  utilizationPercent: number;
  outOfParentCount: number;
  error: string | null;
}

export interface BulkCidrAnalysis {
  entries: BulkCidrEntry[];
  sortedEntries: BulkCidrEntry[];
  invalidLines: BulkInvalidLine[];
  conflicts: BulkCidrConflict[];
  conflictEntryIds: string[];
  availableRanges: AvailableRangesResult;
}

/**
 * IPv4 アドレス文字列を 32 ビット符号なし整数へ変換
 */
export function ipToInt(ip: string): number {
  const octets = ip.split(".").map((o) => parseInt(o, 10));
  return (
    ((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0
  );
}

/**
 * 32 ビット符号なし整数を IPv4 アドレス文字列へ変換
 */
export function intToIp(int: number): string {
  const u = int >>> 0;
  return `${(u >>> 24) & 255}.${(u >>> 16) & 255}.${(u >>> 8) & 255}.${u & 255}`;
}

/**
 * プレフィックス長 (0-32) から 32 ビット符号なしサブネットマスク整数を生成
 */
export function prefixToMaskInt(cidr: number): number {
  if (cidr === 0) return 0;
  return (~0 << (32 - cidr)) >>> 0;
}

/**
 * ホスト数を計算
 * @param cidr CIDR 表記のマスク (0-32)
 * @param mode "standard"（RFC 標準）または "gcp"（GCP VPC 予約 4 IP 控除）
 * @returns 利用可能なホスト数
 */
export function calculateHostCount(
  cidr: number,
  mode: CidrMode = "standard",
): number {
  if (!Number.isInteger(cidr) || cidr < 0 || cidr > 32) {
    throw new Error("CIDR must be between 0 and 32");
  }

  const totalIps = Math.pow(2, 32 - cidr);

  if (mode === "gcp") {
    // GCP VPC サブネットは /29 以上が必要（先頭 2 IP + 末尾 2 IP の計 4 IP を予約）
    if (cidr > GCP_VPC_MAX_PREFIX) return 0;
    return totalIps - GCP_VPC_RESERVED_IPS;
  }

  // /32 と /31 は特殊ケース
  if (cidr === 32) return 1;
  if (cidr === 31) return 2;
  return totalIps - 2;
}

/**
 * サブネットマスクをバイナリ表記に変換
 * @param subnetMask ドット区切りのサブネットマスク (e.g., "255.255.255.0")
 * @returns バイナリ表記 (e.g., "11111111.11111111.11111111.00000000")
 */
export function subnetMaskToBinary(subnetMask: string): string {
  return subnetMask
    .split(".")
    .map((octet) => parseInt(octet, 10).toString(2).padStart(8, "0"))
    .join(".");
}

/**
 * ホスト範囲の開始 IP を計算
 * @param networkAddress ネットワークアドレス
 * @param offset ネットワークアドレスからのオフセット（標準: 1、GCP VPC: 2）
 * @returns ホスト範囲の開始 IP
 */
export function calculateHostRangeStart(
  networkAddress: string,
  offset: number = 1,
): string {
  return intToIp((ipToInt(networkAddress) + offset) >>> 0);
}

/**
 * ホスト範囲の終了 IP を計算
 * @param broadcastAddress ブロードキャストアドレス
 * @param offset ブロードキャストアドレスからのオフセット（標準: 1、GCP VPC: 2）
 * @returns ホスト範囲の終了 IP
 */
export function calculateHostRangeEnd(
  broadcastAddress: string,
  offset: number = 1,
): string {
  return intToIp((ipToInt(broadcastAddress) - offset) >>> 0);
}

/**
 * IP アドレスの形式を検証
 * @param ip IP アドレス文字列
 * @returns 有効な場合 true
 */
export function isValidIpAddress(ip: string): boolean {
  const pattern = /^(\d{1,3}\.){3}\d{1,3}$/;
  if (!pattern.test(ip)) {
    return false;
  }

  const octets = ip.split(".");
  return octets.every((octet) => {
    const num = parseInt(octet, 10);
    return num >= 0 && num <= 255;
  });
}

/**
 * "10.0.0.0/16" 形式の CIDR 文字列を IP とプレフィックス長に分解
 * @param input CIDR 表記文字列
 * @returns パース結果、不正な場合は null
 */
export function parseCidrInput(input: string): ParsedCidr | null {
  const trimmed = input.trim();
  const match = /^(\d{1,3}(?:\.\d{1,3}){3})\s*\/\s*(\d{1,2})$/.exec(trimmed);
  if (!match) return null;

  const ip = match[1];
  const cidr = Number(match[2]);
  if (!isValidIpAddress(ip) || !Number.isInteger(cidr) || cidr < 0 || cidr > 32) {
    return null;
  }

  return { ip, cidr };
}

/**
 * CIDR の完全な計算結果を取得
 * @param ip IP アドレス
 * @param cidr CIDR 表記のマスク
 * @param mode "standard" または "gcp"
 * @returns 計算結果またはエラー時は null
 */
export function calculateCidr(
  ip: string,
  cidr: number,
  mode: CidrMode = "standard",
): CidrCalculationResult | null {
  const trimmedIp = ip.trim();
  if (
    !isValidIpAddress(trimmedIp) ||
    !Number.isInteger(cidr) ||
    cidr < 0 ||
    cidr > 32
  ) {
    return null;
  }

  const ipInt = ipToInt(trimmedIp);
  const maskInt = prefixToMaskInt(cidr);
  const totalIps = Math.pow(2, 32 - cidr);
  const networkInt = (ipInt & maskInt) >>> 0;
  const broadcastInt = (networkInt + totalIps - 1) >>> 0;

  const networkAddress = intToIp(networkInt);
  const broadcastAddress = intToIp(broadcastInt);
  const subnetMask = intToIp(maskInt);
  const hostCount = calculateHostCount(cidr, mode);

  if (mode === "gcp") {
    const gcpUnsupported = cidr > GCP_VPC_MAX_PREFIX;
    return {
      cidrNotation: `${networkAddress}/${cidr}`,
      networkAddress,
      broadcastAddress,
      subnetMask,
      hostRangeStart: gcpUnsupported ? "-" : intToIp((networkInt + 2) >>> 0),
      hostRangeEnd: gcpUnsupported ? "-" : intToIp((broadcastInt - 2) >>> 0),
      hostCount,
      totalIps,
      reservedCount: gcpUnsupported ? totalIps : GCP_VPC_RESERVED_IPS,
      binaryNetmask: subnetMaskToBinary(subnetMask),
      mode,
      gcpGatewayAddress: gcpUnsupported
        ? undefined
        : intToIp((networkInt + 1) >>> 0),
      gcpReservedLastAddress: gcpUnsupported
        ? undefined
        : intToIp((broadcastInt - 1) >>> 0),
      gcpUnsupported,
    };
  }

  // 標準モード: /31 と /32 は特殊ケース
  const hostRangeStart =
    cidr >= 31 ? networkAddress : calculateHostRangeStart(networkAddress, 1);
  const hostRangeEnd =
    cidr >= 31 ? broadcastAddress : calculateHostRangeEnd(broadcastAddress, 1);

  return {
    cidrNotation: `${networkAddress}/${cidr}`,
    networkAddress,
    broadcastAddress,
    subnetMask,
    hostRangeStart,
    hostRangeEnd,
    hostCount,
    totalIps,
    reservedCount: cidr >= 31 ? 0 : 2,
    binaryNetmask: subnetMaskToBinary(subnetMask),
    mode,
  };
}

/**
 * 2 つの CIDR ブロックが重複（Conflict）するか判定
 */
export function checkCidrOverlap(
  cidrA: string,
  cidrB: string,
): CidrOverlapResult {
  const parsedA = parseCidrInput(cidrA);
  if (!parsedA) {
    return {
      valid: false,
      overlaps: false,
      relation: null,
      rangeA: null,
      rangeB: null,
      error: "CIDR A は 10.0.0.0/16 の形式で入力してください",
    };
  }

  const parsedB = parseCidrInput(cidrB);
  if (!parsedB) {
    return {
      valid: false,
      overlaps: false,
      relation: null,
      rangeA: null,
      rangeB: null,
      error: "比較対象の CIDR は 10.0.1.0/24 の形式で入力してください",
    };
  }

  const startA = (ipToInt(parsedA.ip) & prefixToMaskInt(parsedA.cidr)) >>> 0;
  const endA = (startA + Math.pow(2, 32 - parsedA.cidr) - 1) >>> 0;

  const startB = (ipToInt(parsedB.ip) & prefixToMaskInt(parsedB.cidr)) >>> 0;
  const endB = (startB + Math.pow(2, 32 - parsedB.cidr) - 1) >>> 0;

  const overlaps = startA <= endB && startB <= endA;

  let relation: CidrOverlapRelation = "disjoint";
  if (overlaps) {
    if (startA === startB && endA === endB) {
      relation = "identical";
    } else if (startA <= startB && endA >= endB) {
      relation = "a-contains-b";
    } else {
      relation = "b-contains-a";
    }
  }

  return {
    valid: true,
    overlaps,
    relation,
    rangeA: {
      cidrNotation: `${intToIp(startA)}/${parsedA.cidr}`,
      networkAddress: intToIp(startA),
      broadcastAddress: intToIp(endA),
    },
    rangeB: {
      cidrNotation: `${intToIp(startB)}/${parsedB.cidr}`,
      networkAddress: intToIp(startB),
      broadcastAddress: intToIp(endB),
    },
    error: null,
  };
}

/**
 * 指定 CIDR をより細かいプレフィックス長へ等分割した一覧を返す（最大 64 分割）
 */
export function splitSubnet(
  ip: string,
  cidr: number,
  targetPrefix: number,
  mode: CidrMode = "standard",
): SubnetSplitItem[] {
  const trimmedIp = ip.trim();
  if (
    !isValidIpAddress(trimmedIp) ||
    !Number.isInteger(cidr) ||
    !Number.isInteger(targetPrefix) ||
    cidr < 0 ||
    cidr > 32 ||
    targetPrefix <= cidr ||
    targetPrefix > 32 ||
    targetPrefix - cidr > 6
  ) {
    return [];
  }

  const baseNetworkInt = (ipToInt(trimmedIp) & prefixToMaskInt(cidr)) >>> 0;
  const count = Math.pow(2, targetPrefix - cidr);
  const blockSize = Math.pow(2, 32 - targetPrefix);
  const hostCount = calculateHostCount(targetPrefix, mode);
  const gcpUnsupported = mode === "gcp" && targetPrefix > GCP_VPC_MAX_PREFIX;

  const items: SubnetSplitItem[] = [];
  for (let i = 0; i < count; i++) {
    const netInt = (baseNetworkInt + i * blockSize) >>> 0;
    const bcastInt = (netInt + blockSize - 1) >>> 0;
    const networkAddress = intToIp(netInt);
    const broadcastAddress = intToIp(bcastInt);

    let hostRangeStart: string;
    let hostRangeEnd: string;

    if (mode === "gcp") {
      hostRangeStart = gcpUnsupported ? "-" : intToIp((netInt + 2) >>> 0);
      hostRangeEnd = gcpUnsupported ? "-" : intToIp((bcastInt - 2) >>> 0);
    } else if (targetPrefix >= 31) {
      hostRangeStart = networkAddress;
      hostRangeEnd = broadcastAddress;
    } else {
      hostRangeStart = intToIp((netInt + 1) >>> 0);
      hostRangeEnd = intToIp((bcastInt - 1) >>> 0);
    }

    items.push({
      index: i + 1,
      cidrNotation: `${networkAddress}/${targetPrefix}`,
      networkAddress,
      broadcastAddress,
      hostRangeStart,
      hostRangeEnd,
      hostCount,
      gcpUnsupported,
    });
  }

  return items;
}

/**
 * 改行・カンマ区切り、ラベル付き（"prod-nodes: 10.0.0.0/24" や "10.0.0.0/24 # pods"）の
 * 複数 CIDR テキストをパースして正規化する
 */
export function parseBulkCidrList(text: string): BulkCidrParseResult {
  const entries: BulkCidrEntry[] = [];
  const invalidLines: BulkInvalidLine[] = [];

  const lines = text.split(/\r?\n/);
  let entrySeq = 0;

  for (let i = 0; i < lines.length; i++) {
    const lineNumber = i + 1;
    const rawLine = lines[i].trim();
    if (!rawLine || rawLine.startsWith("#") || rawLine.startsWith("//")) {
      continue;
    }

    // 1 行にカンマ区切りで複数 CIDR が並ぶケースにも対応
    const segments = rawLine
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    for (const segment of segments) {
      const cidrMatch = /(\d{1,3}(?:\.\d{1,3}){3})\s*\/\s*(\d{1,2})/.exec(
        segment,
      );
      if (!cidrMatch) {
        invalidLines.push({ lineNumber, raw: segment });
        continue;
      }

      const ip = cidrMatch[1];
      const cidr = Number(cidrMatch[2]);
      if (
        !isValidIpAddress(ip) ||
        !Number.isInteger(cidr) ||
        cidr < 0 ||
        cidr > 32
      ) {
        invalidLines.push({ lineNumber, raw: segment });
        continue;
      }

      const before = segment
        .slice(0, cidrMatch.index)
        .replace(/[:=\-\s]+$/g, "")
        .trim();
      const after = segment
        .slice(cidrMatch.index + cidrMatch[0].length)
        .replace(/^[\s#/:=\-]+/g, "")
        .trim();
      const label = [before, after].filter(Boolean).join(" / ");

      const maskInt = prefixToMaskInt(cidr);
      const totalIps = Math.pow(2, 32 - cidr);
      const networkInt = (ipToInt(ip) & maskInt) >>> 0;
      const broadcastInt = (networkInt + totalIps - 1) >>> 0;
      const networkAddress = intToIp(networkInt);
      const broadcastAddress = intToIp(broadcastInt);

      entrySeq += 1;
      entries.push({
        id: `entry-${entrySeq}`,
        lineNumber,
        label,
        raw: segment,
        ip,
        cidr,
        cidrNotation: `${networkAddress}/${cidr}`,
        networkAddress,
        broadcastAddress,
        networkInt,
        broadcastInt,
        totalIps,
      });
    }
  }

  return { entries, invalidLines };
}

/**
 * 連続する IPv4 整数区間 [startInt, endInt]（両端含む）を最小数のアライン済み CIDR ブロックへ分解
 */
export function rangeToCidrs(
  startInt: number,
  endInt: number,
): AvailableCidrBlock[] {
  if (
    !Number.isFinite(startInt) ||
    !Number.isFinite(endInt) ||
    startInt < 0 ||
    endInt > 0xffffffff ||
    startInt > endInt
  ) {
    return [];
  }

  const blocks: AvailableCidrBlock[] = [];
  let cur = Math.floor(startInt);
  const limit = Math.floor(endInt);

  while (cur <= limit) {
    let blockSize = 1;
    let prefix = 32;

    while (prefix > 0) {
      const nextSize = blockSize * 2;
      if (cur % nextSize !== 0 || cur + nextSize - 1 > limit) {
        break;
      }
      blockSize = nextSize;
      prefix -= 1;
    }

    const end = cur + blockSize - 1;
    const networkAddress = intToIp(cur);
    const broadcastAddress = intToIp(end);
    blocks.push({
      cidrNotation: `${networkAddress}/${prefix}`,
      networkAddress,
      broadcastAddress,
      prefix,
      totalIps: blockSize,
    });

    cur += blockSize;
  }

  return blocks;
}

/**
 * 親 CIDR レンジから使用済み CIDR 一覧を差し引き、空き CIDR ブロックと使用率を算出
 */
export function calculateAvailableCidrs(
  parentCidr: string,
  entries: readonly BulkCidrEntry[],
): AvailableRangesResult {
  const trimmed = parentCidr.trim();
  if (!trimmed) {
    return {
      status: "empty",
      parent: null,
      available: [],
      utilizedIps: 0,
      totalIps: 0,
      utilizationPercent: 0,
      outOfParentCount: 0,
      error: null,
    };
  }

  const parsedParent = parseCidrInput(trimmed);
  if (!parsedParent) {
    return {
      status: "error",
      parent: null,
      available: [],
      utilizedIps: 0,
      totalIps: 0,
      utilizationPercent: 0,
      outOfParentCount: 0,
      error: "親 CIDR は 10.0.0.0/16 の形式で入力してください",
    };
  }

  const parentTotalIps = Math.pow(2, 32 - parsedParent.cidr);
  const parentStart =
    (ipToInt(parsedParent.ip) & prefixToMaskInt(parsedParent.cidr)) >>> 0;
  const parentEnd = parentStart + parentTotalIps - 1;
  const parentNetworkAddress = intToIp(parentStart);
  const parentBroadcastAddress = intToIp(parentEnd);

  const clampedIntervals: Array<{ start: number; end: number }> = [];
  let outOfParentCount = 0;

  for (const entry of entries) {
    if (entry.broadcastInt < parentStart || entry.networkInt > parentEnd) {
      outOfParentCount += 1;
      continue;
    }
    clampedIntervals.push({
      start: Math.max(parentStart, entry.networkInt),
      end: Math.min(parentEnd, entry.broadcastInt),
    });
  }

  clampedIntervals.sort((a, b) => a.start - b.start || a.end - b.end);

  // 重複・隣接する使用済み区間をマージ
  const merged: Array<{ start: number; end: number }> = [];
  for (const interval of clampedIntervals) {
    const last = merged[merged.length - 1];
    if (!last || interval.start > last.end + 1) {
      merged.push({ ...interval });
    } else if (interval.end > last.end) {
      last.end = interval.end;
    }
  }

  let utilizedIps = 0;
  for (const m of merged) {
    utilizedIps += m.end - m.start + 1;
  }

  const available: AvailableCidrBlock[] = [];
  let cursor = parentStart;
  for (const m of merged) {
    if (cursor < m.start) {
      available.push(...rangeToCidrs(cursor, m.start - 1));
    }
    cursor = m.end + 1;
  }
  if (cursor <= parentEnd) {
    available.push(...rangeToCidrs(cursor, parentEnd));
  }

  const utilizationPercent =
    parentTotalIps > 0
      ? Math.round((utilizedIps / parentTotalIps) * 1000) / 10
      : 0;

  return {
    status: "ok",
    parent: {
      cidrNotation: `${parentNetworkAddress}/${parsedParent.cidr}`,
      networkAddress: parentNetworkAddress,
      broadcastAddress: parentBroadcastAddress,
      totalIps: parentTotalIps,
    },
    available,
    utilizedIps,
    totalIps: parentTotalIps,
    utilizationPercent,
    outOfParentCount,
    error: null,
  };
}

/**
 * 複数 CIDR を総当たりで重複チェックし、アドレス昇順一覧および空きレンジ（親 CIDR 指定時）を返す
 */
export function analyzeBulkCidrs(
  text: string,
  parentCidr: string = "",
): BulkCidrAnalysis {
  const { entries, invalidLines } = parseBulkCidrList(text);

  const conflicts: BulkCidrConflict[] = [];
  const conflictIdSet = new Set<string>();

  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const a = entries[i];
      const b = entries[j];
      const overlaps =
        a.networkInt <= b.broadcastInt && b.networkInt <= a.broadcastInt;
      if (!overlaps) continue;

      let relation: Exclude<CidrOverlapRelation, "disjoint">;
      if (a.networkInt === b.networkInt && a.broadcastInt === b.broadcastInt) {
        relation = "identical";
      } else if (
        a.networkInt <= b.networkInt &&
        a.broadcastInt >= b.broadcastInt
      ) {
        relation = "a-contains-b";
      } else {
        relation = "b-contains-a";
      }

      conflicts.push({ entryA: a, entryB: b, relation });
      conflictIdSet.add(a.id);
      conflictIdSet.add(b.id);
    }
  }

  const sortedEntries = [...entries].sort(
    (a, b) =>
      a.networkInt - b.networkInt ||
      a.cidr - b.cidr ||
      a.lineNumber - b.lineNumber,
  );

  const availableRanges = calculateAvailableCidrs(parentCidr, entries);

  return {
    entries,
    sortedEntries,
    invalidLines,
    conflicts,
    conflictEntryIds: Array.from(conflictIdSet),
    availableRanges,
  };
}
