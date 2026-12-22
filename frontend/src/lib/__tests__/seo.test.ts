import { TOOLS } from "@/data/tools";
import { describe, expect, it } from "vitest";
import {
  buildHomeJsonLd,
  buildToolJsonLd,
  getRelatedTools,
  serializeJsonLd,
} from "../seo";

describe("SEO 構造化データ・関連ツールユーティリティ", () => {
  const SITE_URL = "https://toolbox.lec-infra.com";

  describe("buildHomeJsonLd", () => {
    it("WebSite と ItemList（全ツール数分）の JSON-LD を生成する", () => {
      const schemas = buildHomeJsonLd(SITE_URL, TOOLS);
      expect(schemas).toHaveLength(2);
      expect(schemas[0]["@type"]).toBe("WebSite");
      expect(schemas[0].url).toBe("https://toolbox.lec-infra.com/");
      expect(schemas[1]["@type"]).toBe("ItemList");

      const items = schemas[1].itemListElement as Array<{
        position: number;
        name: string;
        url: string;
      }>;
      expect(items).toHaveLength(TOOLS.length);
      expect(items[0].position).toBe(1);
      expect(items[0].url).toBe(`https://toolbox.lec-infra.com${TOOLS[0].href}`);
    });
  });

  describe("buildToolJsonLd", () => {
    it("SoftwareApplication と BreadcrumbList の JSON-LD を生成する", () => {
      const tool = TOOLS.find((t) => t.id === "slo-calc");
      expect(tool).toBeDefined();
      if (!tool) return;

      const schemas = buildToolJsonLd(SITE_URL, tool);
      expect(schemas).toHaveLength(2);

      const app = schemas[0];
      expect(app["@type"]).toBe("SoftwareApplication");
      expect(app.name).toBe(tool.title);
      expect(app.url).toBe("https://toolbox.lec-infra.com/slo-calc");
      expect(app.applicationCategory).toBe("DeveloperApplication");
      expect(app.offers).toMatchObject({ price: "0", priceCurrency: "JPY" });

      const breadcrumb = schemas[1];
      expect(breadcrumb["@type"]).toBe("BreadcrumbList");
      const crumbs = breadcrumb.itemListElement as Array<{
        position: number;
        name: string;
        item: string;
      }>;
      expect(crumbs).toHaveLength(2);
      expect(crumbs[0]).toMatchObject({
        position: 1,
        name: "Home",
        item: "https://toolbox.lec-infra.com/",
      });
      expect(crumbs[1]).toMatchObject({
        position: 2,
        name: tool.title,
        item: "https://toolbox.lec-infra.com/slo-calc",
      });
    });
  });

  describe("getRelatedTools", () => {
    it("現在のツールを除外して関連度の高い 3 ツールを返す", () => {
      const related = getRelatedTools("gke-ip-calc", TOOLS, 3);
      expect(related).toHaveLength(3);
      expect(related.map((t) => t.id)).toEqual([
        "gke-node-packing",
        "cidr-calc",
        "gcp-cost-calc",
      ]);
      expect(related.some((t) => t.id === "gke-ip-calc")).toBe(false);
    });

    it("優先マップに未登録の ID でもフォールバックで他ツールを返す", () => {
      const related = getRelatedTools("unknown-tool", TOOLS, 2);
      expect(related).toHaveLength(2);
    });
  });

  describe("serializeJsonLd", () => {
    it("script タグの閉じタグ注入を防ぐため < をエスケープする", () => {
      const serialized = serializeJsonLd({ text: "</script>" });
      expect(serialized).not.toContain("</script>");
      expect(serialized).toContain("\\u003c/script>");
    });
  });
});
