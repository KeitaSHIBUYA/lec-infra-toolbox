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
