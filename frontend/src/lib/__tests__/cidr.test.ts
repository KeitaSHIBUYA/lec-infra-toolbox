import { describe, expect, it } from "vitest";
import {
  calculateCidr,
  calculateHostCount,
  calculateHostRangeEnd,
  calculateHostRangeStart,
  checkCidrOverlap,
  isValidIpAddress,
  parseCidrInput,
  splitSubnet,
  subnetMaskToBinary,
} from "../cidr";

describe("CIDR / サブネット計算", () => {
  describe("calculateHostCount", () => {
    it("/24 の場合は 254 ホストを返す", () => {
      expect(calculateHostCount(24)).toBe(254);
    });

    it("/32 の場合は 1 を返す（単一ホスト）", () => {
      expect(calculateHostCount(32)).toBe(1);
    });

    it("/31 の場合は 2 を返す（ポイントツーポイント）", () => {
      expect(calculateHostCount(31)).toBe(2);
    });

    it("/16 の場合は 65534 ホストを返す", () => {
      expect(calculateHostCount(16)).toBe(65534);
    });

    it("/8 の場合は 16777214 ホストを返す", () => {
      expect(calculateHostCount(8)).toBe(16777214);
    });

    it("/0 の場合は大規模なネットワーク", () => {
      expect(calculateHostCount(0)).toBe(Math.pow(2, 32) - 2);
    });

    it("GCP VPC モードでは予約 4 IP を控除し、/30 以下は 0 を返す", () => {
      expect(calculateHostCount(24, "gcp")).toBe(252);
      expect(calculateHostCount(28, "gcp")).toBe(12);
      expect(calculateHostCount(29, "gcp")).toBe(4);
      expect(calculateHostCount(30, "gcp")).toBe(0);
      expect(calculateHostCount(32, "gcp")).toBe(0);
    });

    it("範囲外の CIDR でエラーを投げる", () => {
      expect(() => calculateHostCount(-1)).toThrow(
        "CIDR must be between 0 and 32",
      );
      expect(() => calculateHostCount(33)).toThrow(
        "CIDR must be between 0 and 32",
      );
    });
  });

  describe("subnetMaskToBinary", () => {
    it("255.255.255.0 を正しくバイナリに変換する", () => {
      expect(subnetMaskToBinary("255.255.255.0")).toBe(
        "11111111.11111111.11111111.00000000",
      );
    });

    it("255.255.0.0 を正しくバイナリに変換する", () => {
      expect(subnetMaskToBinary("255.255.0.0")).toBe(
        "11111111.11111111.00000000.00000000",
      );
    });

    it("255.255.255.128 を正しくバイナリに変換する", () => {
      expect(subnetMaskToBinary("255.255.255.128")).toBe(
        "11111111.11111111.11111111.10000000",
      );
    });

    it("0.0.0.0 を正しくバイナリに変換する", () => {
      expect(subnetMaskToBinary("0.0.0.0")).toBe(
        "00000000.00000000.00000000.00000000",
      );
    });
  });

  describe("calculateHostRangeStart", () => {
    it("ネットワークアドレスから最初のホストIPを計算する", () => {
      expect(calculateHostRangeStart("192.168.1.0")).toBe("192.168.1.1");
    });

    it("10.0.0.0 の場合", () => {
      expect(calculateHostRangeStart("10.0.0.0")).toBe("10.0.0.1");
    });
  });

  describe("calculateHostRangeEnd", () => {
    it("ブロードキャストアドレスから最後のホストIPを計算する", () => {
      expect(calculateHostRangeEnd("192.168.1.255")).toBe("192.168.1.254");
    });

    it("10.0.0.255 の場合", () => {
      expect(calculateHostRangeEnd("10.0.0.255")).toBe("10.0.0.254");
    });
  });

  describe("isValidIpAddress", () => {
    it("有効な IP アドレスを認識する", () => {
      expect(isValidIpAddress("192.168.1.1")).toBe(true);
      expect(isValidIpAddress("10.0.0.0")).toBe(true);
      expect(isValidIpAddress("172.16.0.1")).toBe(true);
      expect(isValidIpAddress("0.0.0.0")).toBe(true);
      expect(isValidIpAddress("255.255.255.255")).toBe(true);
    });

    it("無効な IP アドレスを拒否する", () => {
      expect(isValidIpAddress("")).toBe(false);
      expect(isValidIpAddress("192.168.1")).toBe(false);
      expect(isValidIpAddress("192.168.1.1.1")).toBe(false);
      expect(isValidIpAddress("256.168.1.1")).toBe(false);
      expect(isValidIpAddress("192.168.1.256")).toBe(false);
      expect(isValidIpAddress("192.168.-1.1")).toBe(false);
      expect(isValidIpAddress("abc.def.ghi.jkl")).toBe(false);
      expect(isValidIpAddress("192.168.1.1/24")).toBe(false);
    });
  });

  describe("parseCidrInput", () => {
    it("10.0.0.0/16 形式の CIDR 表記を IP とプレフィックス長に分解できる", () => {
      expect(parseCidrInput("10.0.0.0/16")).toEqual({
        ip: "10.0.0.0",
        cidr: 16,
      });
      expect(parseCidrInput(" 192.168.1.0 / 24 ")).toEqual({
        ip: "192.168.1.0",
        cidr: 24,
      });
    });

    it("不正な形式は null を返す", () => {
      expect(parseCidrInput("192.168.1.0")).toBeNull();
      expect(parseCidrInput("10.0.0.0/33")).toBeNull();
      expect(parseCidrInput("999.0.0.0/24")).toBeNull();
    });
  });

  describe("calculateCidr", () => {
    it("192.168.1.0/24 の計算結果が正しい", () => {
      const result = calculateCidr("192.168.1.0", 24);

      expect(result).not.toBeNull();
      expect(result!.networkAddress).toBe("192.168.1.0");
      expect(result!.broadcastAddress).toBe("192.168.1.255");
      expect(result!.subnetMask).toBe("255.255.255.0");
      expect(result!.hostRangeStart).toBe("192.168.1.1");
      expect(result!.hostRangeEnd).toBe("192.168.1.254");
      expect(result!.hostCount).toBe(254);
      expect(result!.binaryNetmask).toBe("11111111.11111111.11111111.00000000");
    });

    it("GCP VPC モードで先頭 2 IP・末尾 2 IP を除いた範囲と予約アドレスを返す", () => {
      const result = calculateCidr("10.0.0.0", 24, "gcp");

      expect(result).not.toBeNull();
      expect(result!.hostCount).toBe(252);
      expect(result!.reservedCount).toBe(4);
      expect(result!.hostRangeStart).toBe("10.0.0.2");
      expect(result!.hostRangeEnd).toBe("10.0.0.253");
      expect(result!.gcpGatewayAddress).toBe("10.0.0.1");
      expect(result!.gcpReservedLastAddress).toBe("10.0.0.254");
      expect(result!.gcpUnsupported).toBe(false);
    });

    it("GCP VPC モードで /30 の場合は非対応フラグが立つ", () => {
      const result = calculateCidr("10.0.0.0", 30, "gcp");

      expect(result).not.toBeNull();
      expect(result!.hostCount).toBe(0);
      expect(result!.gcpUnsupported).toBe(true);
    });

    it("10.0.0.0/8 の計算結果が正しい", () => {
      const result = calculateCidr("10.0.0.0", 8);

      expect(result).not.toBeNull();
      expect(result!.networkAddress).toBe("10.0.0.0");
      expect(result!.broadcastAddress).toBe("10.255.255.255");
      expect(result!.subnetMask).toBe("255.0.0.0");
      expect(result!.hostCount).toBe(16777214);
    });

    it("172.16.0.0/16 の計算結果が正しい", () => {
      const result = calculateCidr("172.16.0.0", 16);

      expect(result).not.toBeNull();
      expect(result!.networkAddress).toBe("172.16.0.0");
      expect(result!.broadcastAddress).toBe("172.16.255.255");
      expect(result!.subnetMask).toBe("255.255.0.0");
      expect(result!.hostCount).toBe(65534);
    });

    it("192.168.100.50/28 のようなホスト部がある IP でも正しく計算する", () => {
      const result = calculateCidr("192.168.100.50", 28);

      expect(result).not.toBeNull();
      expect(result!.networkAddress).toBe("192.168.100.48");
      expect(result!.broadcastAddress).toBe("192.168.100.63");
      expect(result!.subnetMask).toBe("255.255.255.240");
      expect(result!.hostCount).toBe(14);
    });

    it("無効な IP アドレスの場合は null を返す", () => {
      const result = calculateCidr("invalid", 24);
      expect(result).toBeNull();
    });
  });

  describe("checkCidrOverlap", () => {
    it("包含関係のある CIDR を重複と判定する", () => {
      const res = checkCidrOverlap("10.0.0.0/16", "10.0.1.0/24");
      expect(res.valid).toBe(true);
      if (!res.valid) return;
      expect(res.overlaps).toBe(true);
      expect(res.relation).toBe("a-contains-b");
    });

    it("同一レンジの CIDR を重複と判定する", () => {
      const res = checkCidrOverlap("192.168.1.5/24", "192.168.1.0/24");
      expect(res.valid).toBe(true);
      if (!res.valid) return;
      expect(res.overlaps).toBe(true);
      expect(res.relation).toBe("identical");
    });

    it("重複しない CIDR を disjoint と判定する", () => {
      const res = checkCidrOverlap("10.0.0.0/24", "10.0.1.0/24");
      expect(res.valid).toBe(true);
      if (!res.valid) return;
      expect(res.overlaps).toBe(false);
      expect(res.relation).toBe("disjoint");
    });

    it("不正な CIDR 入力でエラーを返す", () => {
      const res = checkCidrOverlap("10.0.0.0/24", "invalid");
      expect(res.valid).toBe(false);
    });
  });

  describe("splitSubnet", () => {
    it("192.168.1.0/24 を /26 に 4 分割できる", () => {
      const items = splitSubnet("192.168.1.0", 24, 26, "standard");
      expect(items).toHaveLength(4);
      expect(items[0].cidrNotation).toBe("192.168.1.0/26");
      expect(items[1].cidrNotation).toBe("192.168.1.64/26");
      expect(items[2].cidrNotation).toBe("192.168.1.128/26");
      expect(items[3].cidrNotation).toBe("192.168.1.192/26");
      expect(items[0].hostCount).toBe(62);
    });

    it("GCP VPC モードで分割結果のホスト数が予約 4 IP 控除される", () => {
      const items = splitSubnet("10.0.0.0", 24, 26, "gcp");
      expect(items).toHaveLength(4);
      expect(items[0].hostCount).toBe(60);
      expect(items[0].hostRangeStart).toBe("10.0.0.2");
      expect(items[0].hostRangeEnd).toBe("10.0.0.61");
    });
  });
});
