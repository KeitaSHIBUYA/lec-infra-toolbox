export interface ToolMeta {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  category: "Google Cloud" | "Network" | "Operations" | "Security";
  icon: string;
  href: string;
}

export const TOOLS: ToolMeta[] = [
  {
    id: "gcp-cost-calc",
    title: "GCP 簡易コスト計算機",
    shortTitle: "GCP コスト計算",
    description:
      "Cloud Run, Cloud SQL などの概算コストを日本円ですばやく計算できます。",
    category: "Google Cloud",
    icon: "💰",
    href: "/gcp-cost-calc",
  },
  {
    id: "cidr-calc",
    title: "CIDR / サブネット計算機",
    shortTitle: "CIDR 計算",
    description:
      "IP アドレス範囲からネットマスク、ホスト数、IP レンジを可視化します。",
    category: "Network",
    icon: "🌐",
    href: "/cidr-calc",
  },
  {
    id: "cron-simulator",
    title: "Cron シミュレーター",
    shortTitle: "Cron シミュレーター",
    description:
      "複雑な Cron スケジュール式を日本語で解説し、直近の実行予定時刻をシミュレーションできます。",
    category: "Operations",
    icon: "⏰",
    href: "/cron-simulator",
  },
  {
    id: "ssl-cert-checker",
    title: "SSL 証明書 チェッカー",
    shortTitle: "SSL チェッカー",
    description:
      "SSL 証明書の有効期限、発行元、更新までの残り日数をチェックできます。",
    category: "Security",
    icon: "🔒",
    href: "/ssl-cert-checker",
  },
];
