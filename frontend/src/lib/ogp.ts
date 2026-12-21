import ogs from "open-graph-scraper";

export interface OgpData {
  title: string;
  description: string;
  image: string | null;
  logo: string | null;
  domain: string;
}

const cache = new Map<string, OgpData>();

export async function fetchOgp(url: string): Promise<OgpData> {
  const cached = cache.get(url);
  if (cached) return cached;

  const urlObj = new URL(url);
  const domain = urlObj.hostname;
  const fallbackLogo = `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;

  try {
    const { result } = await ogs({ url, timeout: 5 });
    const data: OgpData = {
      title: result.ogTitle || result.dcTitle || domain,
      description: result.ogDescription || result.dcDescription || "",
      image: result.ogImage?.[0]?.url || null,
      logo: result.favicon
        ? new URL(result.favicon, url).toString()
        : fallbackLogo,
      domain,
    };
    cache.set(url, data);
    return data;
  } catch {
    const fallback: OgpData = {
      title: domain,
      description: "",
      image: null,
      logo: fallbackLogo,
      domain,
    };
    cache.set(url, fallback);
    return fallback;
  }
}
