export type ToolIconId =
  | "cloud"
  | "network"
  | "clock"
  | "shield"
  | "layers"
  | "gauge";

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
      "Cloud Run・Cloud SQL（HA・バックアップ）・Cloud NAT・LB・Egress の月額概算を、為替変更と無料枠込みで試算します。",
    category: "Google Cloud",
    iconId: "cloud",
    spec: "Cloud Run / SQL HA / NAT・LB",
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
  {
    id: "slo-calc",
    title: "SLO / エラーバジェット計算機",
    shortTitle: "SLO / Burn Rate",
    description:
      "目標 SLO から期間別の許容ダウンタイム・残エラーバジェットと Multi-window Burn Rate アラート（Terraform / PromQL）を算出します。",
    category: "Operations",
    iconId: "gauge",
    spec: "Error Budget / Burn Rate + HCL",
    href: "/slo-calc",
  },
];
