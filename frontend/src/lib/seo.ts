import type { ToolMeta } from "@/data/tools";

export type JsonLdObject = Record<string, unknown>;

const AUTHOR_SCHEMA: JsonLdObject = {
  "@type": "Person",
  name: "Keita S.",
  url: "https://portfolio.lec-infra.com/",
};

// ツール間の関連度優先マップ（上にあるほど優先表示）
const RELATED_TOOL_PRIORITY: Record<string, readonly string[]> = {
  "gke-ip-calc": ["gke-node-packing", "cidr-calc", "gcp-cost-calc"],
  "gke-node-packing": ["gke-ip-calc", "gcp-cost-calc", "slo-calc"],
  "gcp-cost-calc": ["gke-node-packing", "gke-ip-calc", "slo-calc"],
  "cidr-calc": ["gke-ip-calc", "gke-node-packing", "ssl-cert-checker"],
  "cron-simulator": ["slo-calc", "ssl-cert-checker", "gcp-cost-calc"],
  "ssl-cert-checker": ["slo-calc", "cidr-calc", "cron-simulator"],
  "slo-calc": ["gke-node-packing", "cron-simulator", "ssl-cert-checker"],
};

/**
 * JSON-LD 文字列を <script> タグへ安全に埋め込める形式にシリアライズ
 */
export function serializeJsonLd(data: JsonLdObject): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/**
 * トップページ用の JSON-LD（WebSite + ItemList）を生成
 */
export function buildHomeJsonLd(
  siteUrl: string,
  tools: readonly ToolMeta[],
): JsonLdObject[] {
  const origin = new URL("/", siteUrl).toString();

  const webSite: JsonLdObject = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "lec-infra Toolbox",
    url: origin,
    inLanguage: "ja",
    description:
      "Google Cloud・SRE・インフラエンジニアの実務に役立つ計算機や便利ツールをまとめたサイトです。",
    author: AUTHOR_SCHEMA,
  };

  const itemList: JsonLdObject = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "lec-infra Toolbox ツール一覧",
    itemListElement: tools.map((tool, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: tool.title,
      description: tool.description,
      url: new URL(tool.href, origin).toString(),
    })),
  };

  return [webSite, itemList];
}

/**
 * 個別ツールページ用の JSON-LD（SoftwareApplication + BreadcrumbList）を生成
 */
export function buildToolJsonLd(
  siteUrl: string,
  tool: ToolMeta,
): JsonLdObject[] {
  const origin = new URL("/", siteUrl).toString();
  const toolUrl = new URL(tool.href, origin).toString();

  const softwareApp: JsonLdObject = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: tool.title,
    description: tool.description,
    url: toolUrl,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Web",
    inLanguage: "ja",
    isAccessibleForFree: true,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "JPY",
    },
    author: AUTHOR_SCHEMA,
  };

  const breadcrumb: JsonLdObject = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: origin,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: tool.title,
        item: toolUrl,
      },
    ],
  };

  return [softwareApp, breadcrumb];
}

/**
 * 現在のツールを除外し、関連度の高いツールを最大 limit 件返す
 */
export function getRelatedTools(
  currentToolId: string,
  tools: readonly ToolMeta[],
  limit: number = 3,
): ToolMeta[] {
  const candidates = tools.filter((t) => t.id !== currentToolId);
  if (candidates.length === 0 || limit <= 0) return [];

  const byId = new Map(candidates.map((t) => [t.id, t]));
  const picked: ToolMeta[] = [];
  const usedIds = new Set<string>();

  const priorityIds = RELATED_TOOL_PRIORITY[currentToolId] ?? [];
  for (const id of priorityIds) {
    const match = byId.get(id);
    if (match && !usedIds.has(match.id)) {
      picked.push(match);
      usedIds.add(match.id);
      if (picked.length >= limit) return picked;
    }
  }

  for (const tool of candidates) {
    if (!usedIds.has(tool.id)) {
      picked.push(tool);
      usedIds.add(tool.id);
      if (picked.length >= limit) break;
    }
  }

  return picked;
}
