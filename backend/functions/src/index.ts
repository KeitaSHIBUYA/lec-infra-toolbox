import { onRequest } from "firebase-functions/v2/https";
import * as dns from "dns";
import * as net from "net";
import * as tls from "tls";

const ALLOWED_CORS_ORIGINS: (string | RegExp)[] = [
  "https://toolbox.lec-infra.com",
  /^https:\/\/[a-z0-9-]+\.toolbox\.lec-infra\.com$/i,
  /^https:\/\/.*\.workers\.dev$/,
  /^http:\/\/localhost(:\d+)?$/,
];

const HOSTNAME_REGEX =
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

interface ChainCertificate {
  subject: string;
  issuer: string;
  validTo: string;
  isSelfSigned: boolean;
}

interface CertificateInfo {
  subject: string;
  issuer: string;
  validFrom: string;
  validTo: string;
  daysRemaining: number;
  isValid: boolean;
  authorized: boolean;
  authorizationError: string | null;
  hostnameMatch: boolean;
  subjectAltNames: string[];
  protocol: string | null;
  chain: ChainCertificate[];
  hasIntermediateCert: boolean;
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split(".").map((part) => Number(part));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b, c] = parts;

  if (a === 0) return true; // 0.0.0.0/8 (This network)
  if (a === 10) return true; // 10.0.0.0/8 (Private)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (Loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (Link-local / Cloud Metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (Private)
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24 (IETF Protocol)
  if (a === 192 && b === 0 && c === 2) return true; // 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (Private)
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 (Benchmarking)
  if (a === 198 && b === 51 && c === 100) return true; // 198.51.100.0/24 (TEST-NET-2)
  if (a === 203 && b === 0 && c === 113) return true; // 203.0.113.0/24 (TEST-NET-3)
  if (a >= 224) return true; // 224.0.0.0/4 (Multicast) & 240.0.0.0/4 (Reserved/Broadcast)

  return false;
}

function expandIpv6ToHextets(ip: string): number[] | null {
  const withoutZone = ip.split("%")[0].toLowerCase();
  const hasDoubleColon = withoutZone.includes("::");
  const halves = withoutZone.split("::");
  if (halves.length > 2) return null;

  const parseSegmentList = (segmentStr: string): number[] | null => {
    if (!segmentStr) return [];
    const tokens = segmentStr.split(":");
    const result: number[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (token.includes(".")) {
        if (i !== tokens.length - 1) return null;
        const v4Parts = token.split(".").map((p) => Number(p));
        if (
          v4Parts.length !== 4 ||
          v4Parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)
        ) {
          return null;
        }
        result.push((v4Parts[0] << 8) | v4Parts[1]);
        result.push((v4Parts[2] << 8) | v4Parts[3]);
      } else {
        const val = parseInt(token, 16);
        if (Number.isNaN(val) || val < 0 || val > 0xffff) return null;
        result.push(val);
      }
    }
    return result;
  };

  const left = parseSegmentList(halves[0]);
  const right = hasDoubleColon ? parseSegmentList(halves[1]) : [];
  if (!left || !right) return null;

  if (!hasDoubleColon) {
    return left.length === 8 ? left : null;
  }

  const missing = 8 - (left.length + right.length);
  if (missing < 1) return null;
  return [...left, ...new Array<number>(missing).fill(0), ...right];
}

function isPrivateOrReservedIpv6(ip: string): boolean {
  const h = expandIpv6ToHextets(ip);
  if (!h) return true;

  // :: (Unspecified) & ::1 (Loopback)
  const firstSevenZero = h.slice(0, 7).every((v) => v === 0);
  if (firstSevenZero && (h[7] === 0 || h[7] === 1)) return true;

  // ::ffff:0:0/96 (IPv4-mapped IPv6)
  if (h.slice(0, 5).every((v) => v === 0) && h[5] === 0xffff) {
    const mappedV4 = `${h[6] >> 8}.${h[6] & 0xff}.${h[7] >> 8}.${h[7] & 0xff}`;
    return isPrivateOrReservedIpv4(mappedV4);
  }

  // 64:ff9b::/96 (NAT64 well-known prefix)
  if (h[0] === 0x0064 && h[1] === 0xff9b && h.slice(2, 6).every((v) => v === 0)) {
    const embeddedV4 = `${h[6] >> 8}.${h[6] & 0xff}.${h[7] >> 8}.${h[7] & 0xff}`;
    return isPrivateOrReservedIpv4(embeddedV4);
  }

  // 100::/64 (Discard-Only)
  if (h[0] === 0x0100 && h[1] === 0 && h[2] === 0 && h[3] === 0) return true;

  // 2001:db8::/32 (Documentation)
  if (h[0] === 0x2001 && h[1] === 0x0db8) return true;

  // fc00::/7 (Unique Local Address)
  if ((h[0] & 0xfe00) === 0xfc00) return true;

  // fe80::/10 (Link-Local) & fec0::/10 (Deprecated Site-Local)
  if ((h[0] & 0xffc0) === 0xfe80 || (h[0] & 0xffc0) === 0xfec0) return true;

  // ff00::/8 (Multicast)
  if ((h[0] & 0xff00) === 0xff00) return true;

  return false;
}

function isPrivateOrReservedIp(ip: string): boolean {
  const ipVersion = net.isIP(ip);
  if (ipVersion === 4) return isPrivateOrReservedIpv4(ip);
  if (ipVersion === 6) return isPrivateOrReservedIpv6(ip);
  return true;
}

function parseAndValidateHostname(rawDomain: string): string {
  const trimmed = rawDomain.trim();
  if (!trimmed) {
    throw new ValidationError("Domain is required");
  }

  const stripped = trimmed.replace(/^https?:\/\//i, "");
  const authority = stripped.split(/[/?#]/)[0];

  if (!authority || authority.includes("@")) {
    throw new ValidationError("Invalid domain format");
  }

  let hostname: string;
  if (authority.startsWith("[")) {
    const closingIdx = authority.indexOf("]");
    if (closingIdx === -1) {
      throw new ValidationError("Invalid IPv6 host format");
    }
    hostname = authority.slice(1, closingIdx);
  } else if (net.isIP(authority) === 6) {
    hostname = authority;
  } else {
    hostname = authority.split(":")[0];
  }

  hostname = hostname.toLowerCase().replace(/\.$/, "");

  if (!hostname || hostname.length > 253) {
    throw new ValidationError("Invalid domain format");
  }

  if (net.isIP(hostname) !== 0) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new ValidationError("Private or reserved IP addresses are not allowed");
    }
    return hostname;
  }

  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".localdomain")
  ) {
    throw new ValidationError("Local or internal hostnames are not allowed");
  }

  if (!HOSTNAME_REGEX.test(hostname)) {
    throw new ValidationError("Invalid domain format");
  }

  return hostname;
}

async function resolveAndValidateHost(
  hostname: string,
): Promise<{ ip: string; family: 4 | 6 }> {
  const literalVersion = net.isIP(hostname);
  if (literalVersion !== 0) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new ValidationError("Private or reserved IP addresses are not allowed");
    }
    return { ip: hostname, family: literalVersion as 4 | 6 };
  }

  let records: dns.LookupAddress[];
  try {
    records = await dns.promises.lookup(hostname, { all: true });
  } catch {
    throw new ValidationError(`Could not resolve domain: ${hostname}`);
  }

  if (!records || records.length === 0) {
    throw new ValidationError(`Could not resolve domain: ${hostname}`);
  }

  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new ValidationError("Resolved IP address is private or reserved");
    }
  }

  const preferred = records.find((r) => r.family === 4) ?? records[0];
  return { ip: preferred.address, family: preferred.family as 4 | 6 };
}

function extractAuthError(err: unknown): string | null {
  if (!err) return null;
  if (typeof err === "string") return err;
  if (err instanceof Error) {
    const code = (err as NodeJS.ErrnoException).code;
    return code ? `${code}: ${err.message}` : err.message;
  }
  return String(err);
}

function parseSubjectAltNames(subjectaltname?: string): string[] {
  if (!subjectaltname) return [];
  return subjectaltname
    .split(",")
    .map((entry) => entry.trim().replace(/^DNS:/i, ""))
    .filter(Boolean);
}

function extractCertificateChain(
  leafCert: tls.DetailedPeerCertificate,
): ChainCertificate[] {
  const chain: ChainCertificate[] = [];
  const seen = new Set<string>();
  let current: tls.DetailedPeerCertificate | undefined = leafCert;

  while (current && Object.keys(current).length > 0 && chain.length < 10) {
    const key =
      current.fingerprint256 ||
      `${current.subject?.CN ?? ""}:${current.valid_to ?? ""}`;
    if (seen.has(key)) break;
    seen.add(key);

    const subj = current.subject?.CN || current.subject?.O || "";
    const iss = current.issuer?.CN || current.issuer?.O || "";
    const next: tls.DetailedPeerCertificate | undefined =
      current.issuerCertificate;
    const isSelfSigned =
      Boolean(
        current.fingerprint256 &&
          next?.fingerprint256 === current.fingerprint256,
      ) ||
      (Boolean(subj) && subj === iss && current.subject?.O === current.issuer?.O);

    chain.push({
      subject: subj,
      issuer: iss,
      validTo: current.valid_to ? new Date(current.valid_to).toISOString() : "",
      isSelfSigned,
    });

    if (!next || next === current) break;
    current = next;
  }

  return chain;
}

// 証明書取得のヘルパー関数
function getCertificateInfo(
  hostname: string,
  resolvedIp: string,
): Promise<CertificateInfo> {
  return new Promise((resolve, reject) => {
    const connectOptions: tls.ConnectionOptions = {
      host: resolvedIp,
      port: 443,
      rejectUnauthorized: false, // 期限切れ・自己署名も診断情報を返すため接続自体は継続し、socket.authorized で検証結果を判定する
      ...(net.isIP(hostname) === 0 ? { servername: hostname } : {}),
    };

    const socket = tls.connect(connectOptions, () => {
      const cert = socket.getPeerCertificate(true);

      if (!cert || Object.keys(cert).length === 0) {
        socket.end();
        return reject(new Error("No certificate found"));
      }

      const validTo = new Date(cert.valid_to);
      const validFrom = new Date(cert.valid_from);
      const daysRemaining = Math.floor(
        (validTo.getTime() - Date.now()) / (1000 * 60 * 60 * 24),
      );

      const subjectAltNames = parseSubjectAltNames(cert.subjectaltname);
      const identityError = tls.checkServerIdentity(hostname, cert);
      const hostnameMatch = identityError === undefined;
      const authorized = socket.authorized && hostnameMatch;
      const authorizationError = socket.authorized
        ? identityError
          ? extractAuthError(identityError)
          : null
        : extractAuthError(socket.authorizationError) ||
          "Certificate verification failed";

      const chain = extractCertificateChain(cert);
      const hasIntermediateCert = chain.length > 1;
      const protocol = socket.getProtocol() || null;

      resolve({
        subject: cert.subject?.CN || subjectAltNames[0] || "",
        issuer: cert.issuer?.O || cert.issuer?.CN || "",
        validFrom: validFrom.toISOString(),
        validTo: validTo.toISOString(),
        daysRemaining,
        isValid: authorized && daysRemaining > 0,
        authorized,
        authorizationError,
        hostnameMatch,
        subjectAltNames,
        protocol,
        chain,
        hasIntermediateCert,
      });

      socket.end();
    });

    socket.on("error", (err) => {
      reject(new Error(`Connection failed: ${err.message}`));
    });

    // タイムアウト設定 (10秒)
    socket.setTimeout(10000, () => {
      socket.destroy();
      reject(new Error("Connection timed out"));
    });
  });
}

export const sslCertChecker = onRequest(
  {
    region: "asia-northeast1",
    cors: ALLOWED_CORS_ORIGINS,
    maxInstances: 3,
    concurrency: 20,
    memory: "256MiB",
    timeoutSeconds: 15,
  },
  async (req, res) => {
    const domain = req.query.domain as string;

    if (!domain) {
      res.status(400).json({ error: "Domain is required" });
      return;
    }

    try {
      const hostname = parseAndValidateHostname(domain);
      const resolved = await resolveAndValidateHost(hostname);
      const certInfo = await getCertificateInfo(hostname, resolved.ip);
      res.json(certInfo);
    } catch (error: unknown) {
      if (error instanceof ValidationError) {
        res.status(400).json({ error: error.message });
        return;
      }
      const message =
        error instanceof Error ? error.message : "Failed to fetch certificate";
      res.status(500).json({ error: message });
    }
  },
);
