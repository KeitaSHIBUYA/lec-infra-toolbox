export type ToolIconId = "cloud" | "network" | "clock" | "shield" | "layers";

export interface ToolMeta {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  category: "Google Cloud" | "Network" | "Operations" | "Security";
  iconId: ToolIconId;
  spec: string;
  href: string;
}

export const TOOLS: ToolMeta[] = [
  {
    id: "gke-ip-calc",
    title: "GKE サブネット / IP 設計計算機",
    shortTitle: "GKE IP 設計",
    description:
      "最大 Node・Pod・Service 数から GKE VPC ネイティブクラスタに必要な CIDR を逆算し、Terraform スニペットを生成します。",
    category: "Google Cloud",
    iconId: "layers",
    spec: "Nodes / Pods / Services + HCL",
    href: "/gke-ip-calc",
  },
  {
    id: "gcp-cost-calc",
    title: "GCP 簡易コスト計算機",
    shortTitle: "GCP コスト計算",
    description:
      "Cloud Run・Cloud SQL 構成の月額概算コストを、東京リージョンのレートと無料枠込みで日本円試算します。",
    category: "Google Cloud",
    iconId: "cloud",
    spec: "asia-northeast1 / 無料枠控除",
    href: "/gcp-cost-calc",
  },
  {
    id: "cidr-calc",
    title: "CIDR / サブネット計算機",
    shortTitle: "CIDR 計算",
    description:
      "CIDR の一括ペーストから GCP VPC 予約 4 IP 控除、重複（Conflict）チェック、サブネット分割までを即座に算出します。",
    category: "Network",
    iconId: "network",
    spec: "IPv4 / GCP VPC / 重複チェック",
    href: "/cidr-calc",
  },
  {
    id: "cron-simulator",
    title: "Cron シミュレーター",
    shortTitle: "Cron シミュレーター",
    description:
      "5 フィールドの Cron 式を日本語でわかりやすく解説し、JST / UTC 並列で直近の実行予定時刻をシミュレーションします。",
    category: "Operations",
    iconId: "clock",
    spec: "5-field / JST・UTC / URL 共有",
    href: "/cron-simulator",
  },
  {
    id: "ssl-cert-checker",
    title: "SSL 証明書チェッカー",
    shortTitle: "SSL チェッカー",
    description:
      "ドメインの SSL 証明書有効期限、発行元、SANs、TLS プロトコル、証明書チェーン検証結果を確認します。",
    category: "Security",
    iconId: "shield",
    spec: "TLS / SANs / Chain 検証",
    href: "/ssl-cert-checker",
  },
];
