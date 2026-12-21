// GKE VPC ネイティブクラスタ サブネット / IP 設計計算機ユーティリティ

export const GCP_VPC_RESERVED_IPS = 4;
export const GKE_MIN_NODES = 1;
export const GKE_MAX_NODES = 15000;
export const GKE_MIN_PODS_PER_NODE = 8;
export const GKE_MAX_PODS_PER_NODE = 256;
export const GKE_MIN_SERVICES = 1;
export const GKE_MAX_SERVICES = 65536;

export interface GkeIpInput {
  maxNodes: number;
  maxPodsPerNode: number;
  maxServices: number;
}

export interface NodesRangeResult {
  minPrefix: number;
  recommendedPrefix: number;
  minTotalIps: number;
  minUsableIps: number;
  recommendedTotalIps: number;
  recommendedUsableIps: number;
  reservedIps: number;
}

export interface PodsRangeResult {
  nodePodPrefix: number;
  ipsPerNode: number;
  requiredPodIps: number;
  minPrefix: number;
  recommendedPrefix: number;
  minCapacityIps: number;
  minMaxNodesSupported: number;
  recommendedCapacityIps: number;
  recommendedMaxNodesSupported: number;
}

export interface ServicesRangeResult {
  minPrefix: number;
  recommendedPrefix: number;
  minCapacityIps: number;
  recommendedCapacityIps: number;
}

export interface GkeIpPlan {
  input: GkeIpInput;
  nodes: NodesRangeResult;
  pods: PodsRangeResult;
  services: ServicesRangeResult;
  error: null;
}

export interface GkeIpError {
  input: GkeIpInput;
  nodes: null;
  pods: null;
  services: null;
  error: string;
}

export type GkeIpResult = GkeIpPlan | GkeIpError;

export type TerraformCidrMode = "recommended" | "minimum";

export interface TerraformSnippetOptions {
  subnetName?: string;
  region?: string;
  podsRangeName?: string;
  servicesRangeName?: string;
}

/**
 * 必要ホスト数を収容できる最小のサブネット（最大のプレフィックス長）を返す
 */
export function findMinPrefix(
  requiredHosts: number,
  minPrefix: number,
  maxPrefix: number,
  reservedIps: number = 0,
): number {
  for (let prefix = maxPrefix; prefix >= minPrefix; prefix--) {
    const capacity = 2 ** (32 - prefix) - reservedIps;
    if (capacity >= requiredHosts) {
      return prefix;
    }
  }
  return minPrefix;
}

/**
 * Node あたり最大 Pod 数から GKE の 2 倍 IP 予約ルールに基づく Node 単位の Pod CIDR プレフィックスを算出
 * 例: 110 Pods -> 220 IP 以上 -> /24 (256 IP)
 */
export function getPerNodePodPrefix(maxPodsPerNode: number): number {
  return findMinPrefix(maxPodsPerNode * 2, 23, 28, 0);
}

/**
 * GKE VPC ネイティブクラスタの Nodes / Pods / Services CIDR を逆算
 */
export function calculateGkeIpPlan(input: GkeIpInput): GkeIpResult {
  const { maxNodes, maxPodsPerNode, maxServices } = input;

  if (
    !Number.isInteger(maxNodes) ||
    maxNodes < GKE_MIN_NODES ||
    maxNodes > GKE_MAX_NODES
  ) {
    return {
      input,
      nodes: null,
      pods: null,
      services: null,
      error: `最大 Node 数は ${GKE_MIN_NODES} 〜 ${GKE_MAX_NODES.toLocaleString()} の整数で入力してください`,
    };
  }

  if (
    !Number.isInteger(maxPodsPerNode) ||
    maxPodsPerNode < GKE_MIN_PODS_PER_NODE ||
    maxPodsPerNode > GKE_MAX_PODS_PER_NODE
  ) {
    return {
      input,
      nodes: null,
      pods: null,
      services: null,
      error: `Node あたり最大 Pod 数は ${GKE_MIN_PODS_PER_NODE} 〜 ${GKE_MAX_PODS_PER_NODE} の整数で入力してください`,
    };
  }

  if (
    !Number.isInteger(maxServices) ||
    maxServices < GKE_MIN_SERVICES ||
    maxServices > GKE_MAX_SERVICES
  ) {
    return {
      input,
      nodes: null,
      pods: null,
      services: null,
      error: `最大 Service 数は ${GKE_MIN_SERVICES} 〜 ${GKE_MAX_SERVICES.toLocaleString()} の整数で入力してください`,
    };
  }

  // 1. Primary レンジ（Nodes 用）: GCP VPC 予約 4 IP を控除（最小 /29、最大 /8）
  const nodesMinPrefix = findMinPrefix(maxNodes, 8, 29, GCP_VPC_RESERVED_IPS);
  const nodesRecPrefix = Math.max(8, nodesMinPrefix - 1);
  const nodesMinTotal = 2 ** (32 - nodesMinPrefix);
  const nodesRecTotal = 2 ** (32 - nodesRecPrefix);

  // 2. Secondary レンジ（Pods 用）: Node ごとに 2 倍ルールで CIDR ブロックを割り当て
  const nodePodPrefix = getPerNodePodPrefix(maxPodsPerNode);
  const ipsPerNode = 2 ** (32 - nodePodPrefix);
  const requiredPodIps = maxNodes * ipsPerNode;
  const podsMinPrefix = findMinPrefix(
    requiredPodIps,
    8,
    Math.min(28, nodePodPrefix),
    0,
  );
  const podsRecPrefix = Math.max(8, podsMinPrefix - 1);
  const podsMinCapacity = 2 ** (32 - podsMinPrefix);
  const podsRecCapacity = 2 ** (32 - podsRecPrefix);

  // 3. Secondary レンジ（Services 用）: GKE 要件 /27 〜 /16
  const servicesMinPrefix = findMinPrefix(maxServices, 16, 27, 0);
  const servicesRecPrefix = Math.max(16, servicesMinPrefix - 1);

  return {
    input,
    nodes: {
      minPrefix: nodesMinPrefix,
      recommendedPrefix: nodesRecPrefix,
      minTotalIps: nodesMinTotal,
      minUsableIps: nodesMinTotal - GCP_VPC_RESERVED_IPS,
      recommendedTotalIps: nodesRecTotal,
      recommendedUsableIps: nodesRecTotal - GCP_VPC_RESERVED_IPS,
      reservedIps: GCP_VPC_RESERVED_IPS,
    },
    pods: {
      nodePodPrefix,
      ipsPerNode,
      requiredPodIps,
      minPrefix: podsMinPrefix,
      recommendedPrefix: podsRecPrefix,
      minCapacityIps: podsMinCapacity,
      minMaxNodesSupported: Math.floor(podsMinCapacity / ipsPerNode),
      recommendedCapacityIps: podsRecCapacity,
      recommendedMaxNodesSupported: Math.floor(podsRecCapacity / ipsPerNode),
    },
    services: {
      minPrefix: servicesMinPrefix,
      recommendedPrefix: servicesRecPrefix,
      minCapacityIps: 2 ** (32 - servicesMinPrefix),
      recommendedCapacityIps: 2 ** (32 - servicesRecPrefix),
    },
    error: null,
  };
}

/**
 * そのままコピペできる google_compute_subnetwork の Terraform スニペットを生成
 */
export function generateTerraformSnippet(
  plan: GkeIpPlan,
  mode: TerraformCidrMode = "recommended",
  options: TerraformSnippetOptions = {},
): string {
  const {
    subnetName = "gke-cluster-subnet",
    region = "asia-northeast1",
    podsRangeName = "gke-pods-range",
    servicesRangeName = "gke-services-range",
  } = options;

  const nodesPrefix =
    mode === "recommended"
      ? plan.nodes.recommendedPrefix
      : plan.nodes.minPrefix;
  const podsPrefix =
    mode === "recommended" ? plan.pods.recommendedPrefix : plan.pods.minPrefix;
  const servicesPrefix =
    mode === "recommended"
      ? plan.services.recommendedPrefix
      : plan.services.minPrefix;

  const primaryCidr = `10.0.0.0/${nodesPrefix}`;
  // Pods が /10 未満（超大規模）の場合は別ブロック（100.64.0.0）を使って重複を回避
  const podsBase = podsPrefix >= 10 ? "10.64.0.0" : "100.64.0.0";
  const podsCidr = `${podsBase}/${podsPrefix}`;
  const servicesCidr = `10.128.0.0/${servicesPrefix}`;

  return `resource "google_compute_subnetwork" "gke_subnet" {
  name          = "${subnetName}"
  ip_cidr_range = "${primaryCidr}"
  region        = "${region}"
  network       = google_compute_network.vpc.id

  private_ip_google_access = true

  secondary_ip_range {
    range_name    = "${podsRangeName}"
    ip_cidr_range = "${podsCidr}"
  }

  secondary_ip_range {
    range_name    = "${servicesRangeName}"
    ip_cidr_range = "${servicesCidr}"
  }
}`;
}
