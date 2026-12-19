import dns from "node:dns/promises";
import net from "node:net";

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const IMAGE_FETCH_TIMEOUT_MS = 8000;

export interface InlineImagePart {
  inlineData: {
    mimeType: AllowedImageMimeType;
    data: string;
  };
}

export class ImageValidationError extends Error {
  readonly status: number;
  readonly code:
    | "invalid_url"
    | "untrusted_origin"
    | "invalid_mime"
    | "oversized"
    | "timeout"
    | "fetch_failed";

  constructor(
    message: string,
    status: number,
    code: ImageValidationError["code"]
  ) {
    super(message);
    this.name = "ImageValidationError";
    this.status = status;
    this.code = code;
  }
}

export interface StorageFileReader {
  getMetadata(): Promise<
    [{ contentType?: string; size?: string | number }, ...unknown[]]
  >;
  download(): Promise<[Buffer]>;
}

export interface ImageLoaderDeps {
  configuredBucket?: string;
  trustedOrigins?: string[];
  getStorageFile?: (bucket: string, objectPath: string) => StorageFileReader;
  lookupHost?: (hostname: string) => Promise<Array<{ address: string }>>;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
  maxBytes?: number;
}

export function isAllowedMimeType(
  mimeType: string
): mimeType is AllowedImageMimeType {
  return (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mimeType);
}

export function hasValidImageMagicBytes(
  buf: Buffer,
  mimeType: AllowedImageMimeType
): boolean {
  if (mimeType === "image/jpeg") {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mimeType === "image/webp") {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a >= 224) return true; // multicast / reserved
  return false;
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.trim().toLowerCase();
  const zoneIndex = normalized.indexOf("%");
  const cleanIp = zoneIndex >= 0 ? normalized.slice(0, zoneIndex) : normalized;

  const ipVersion = net.isIP(cleanIp);
  if (ipVersion === 4) {
    return isPrivateOrReservedIpv4(cleanIp);
  }
  if (ipVersion === 6) {
    if (cleanIp === "::" || cleanIp === "::1") return true;
    if (cleanIp.startsWith("::ffff:")) {
      const mapped = cleanIp.slice("::ffff:".length);
      if (net.isIP(mapped) === 4) {
        return isPrivateOrReservedIpv4(mapped);
      }
    }
    // fc00::/7 (unique local) and fe80::/10 (link-local)
    if (/^(fc|fd)[0-9a-f]{2}:/.test(cleanIp)) return true;
    if (/^fe[89ab][0-9a-f]:/.test(cleanIp)) return true;
    return false;
  }
  return true;
}

function isDisallowedHostname(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!lower) return true;
  if (
    lower === "localhost" ||
    lower.endsWith(".localhost") ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    return true;
  }
  if (net.isIP(lower) !== 0) {
    return true;
  }
  return false;
}

function getTrustedOriginsFromEnv(explicit?: string[]): Set<string> {
  if (explicit) {
    return new Set(
      explicit
        .map((o) => o.trim())
        .filter(Boolean)
        .map((o) => new URL(o).origin)
    );
  }
  const raw = process.env.TRUSTED_IMAGE_ORIGINS || "";
  const origins = new Set<string>();
  for (const entry of raw.split(",")) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "https:") {
        origins.add(parsed.origin);
      }
    } catch {
      // Ignore malformed env entry
    }
  }
  return origins;
}

function parseFirebaseStorageRef(
  ref: string,
  configuredBucket: string
): { bucket: string; objectPath: string } | null {
  if (ref.startsWith("/api/media/file?")) {
    try {
      const url = new URL(ref, "https://civicque.local");
      const objectPath = url.searchParams.get("path")?.trim() || "";
      if (!objectPath || objectPath.includes("..")) return null;
      return { bucket: configuredBucket, objectPath };
    } catch {
      return null;
    }
  }

  if (ref.startsWith("gs://")) {
    const withoutScheme = ref.slice("gs://".length);
    const slashIdx = withoutScheme.indexOf("/");
    if (slashIdx <= 0) return null;
    const bucket = withoutScheme.slice(0, slashIdx);
    const objectPath = withoutScheme.slice(slashIdx + 1);
    if (!objectPath || objectPath.includes("..")) return null;
    if (bucket !== configuredBucket) return null;
    return { bucket, objectPath };
  }

  try {
    const url = new URL(ref);
    if (url.protocol !== "https:") return null;
    if (url.port && url.port !== "443") return null;

    if (url.hostname === "firebasestorage.googleapis.com") {
      const match = url.pathname.match(/^\/v0\/b\/([^/]+)\/o\/(.+)$/);
      if (!match) return null;
      const bucket = decodeURIComponent(match[1]);
      const objectPath = decodeURIComponent(match[2]);
      if (bucket !== configuredBucket || !objectPath || objectPath.includes("..")) {
        return null;
      }
      return { bucket, objectPath };
    }

    if (url.hostname === "storage.googleapis.com") {
      const parts = url.pathname.replace(/^\/+/, "").split("/");
      if (parts.length < 2) return null;
      const bucket = decodeURIComponent(parts[0]);
      const objectPath = decodeURIComponent(parts.slice(1).join("/"));
      if (bucket !== configuredBucket || !objectPath || objectPath.includes("..")) {
        return null;
      }
      return { bucket, objectPath };
    }
  } catch {
    return null;
  }

  return null;
}

function parseDataUrl(
  dataUrl: string,
  maxBytes: number
): InlineImagePart {
  const maxBase64Length = Math.ceil((maxBytes * 4) / 3) + 16;
  if (dataUrl.length > maxBase64Length + 64) {
    throw new ImageValidationError(
      "Image exceeds the maximum allowed size of 5 MB.",
      413,
      "oversized"
    );
  }

  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    throw new ImageValidationError(
      "Invalid data URL format for image.",
      400,
      "invalid_url"
    );
  }

  const mimeType = match[1].toLowerCase();
  if (!isAllowedMimeType(mimeType)) {
    throw new ImageValidationError(
      "Unsupported image MIME type. Allowed: image/jpeg, image/png, image/webp.",
      400,
      "invalid_mime"
    );
  }

  const buffer = Buffer.from(match[2], "base64");
  if (buffer.byteLength === 0) {
    throw new ImageValidationError(
      "Image payload is empty.",
      400,
      "invalid_url"
    );
  }
  if (buffer.byteLength > maxBytes) {
    throw new ImageValidationError(
      "Image exceeds the maximum allowed size of 5 MB.",
      413,
      "oversized"
    );
  }
  if (!hasValidImageMagicBytes(buffer, mimeType)) {
    throw new ImageValidationError(
      "Image content does not match declared MIME type.",
      400,
      "invalid_mime"
    );
  }

  return {
    inlineData: {
      mimeType,
      data: buffer.toString("base64"),
    },
  };
}

async function readResponseWithLimit(
  response: Response,
  maxBytes: number
): Promise<Buffer> {
  if (!response.body) {
    const ab = await response.arrayBuffer();
    if (ab.byteLength > maxBytes) {
      throw new ImageValidationError(
        "Image exceeds the maximum allowed size of 5 MB.",
        413,
        "oversized"
      );
    }
    return Buffer.from(ab);
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new ImageValidationError(
        "Image exceeds the maximum allowed size of 5 MB.",
        413,
        "oversized"
      );
    }
    chunks.push(value);
  }

  return Buffer.concat(chunks, totalBytes);
}

export async function loadIssueImageAsInlinePart(
  imageRef: string,
  deps: ImageLoaderDeps = {}
): Promise<InlineImagePart> {
  const maxBytes = deps.maxBytes ?? MAX_IMAGE_BYTES;
  const timeoutMs = deps.timeoutMs ?? IMAGE_FETCH_TIMEOUT_MS;
  const trimmed = imageRef.trim();

  if (!trimmed) {
    throw new ImageValidationError(
      "Image reference is required.",
      400,
      "invalid_url"
    );
  }

  if (trimmed.startsWith("data:")) {
    return parseDataUrl(trimmed, maxBytes);
  }

  const configuredBucket =
    deps.configuredBucket ??
    process.env.FIREBASE_STORAGE_BUCKET ??
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ??
    "";

  if (configuredBucket && deps.getStorageFile) {
    const storageRef = parseFirebaseStorageRef(trimmed, configuredBucket);
    if (storageRef) {
      const file = deps.getStorageFile(storageRef.bucket, storageRef.objectPath);
      const timer = new Promise<never>((_, reject) =>
        setTimeout(
          () =>
            reject(
              new ImageValidationError(
                "Timed out retrieving image from storage.",
                504,
                "timeout"
              )
            ),
          timeoutMs
        )
      );

      const [metadata] = await Promise.race([file.getMetadata(), timer]);
      const declaredSize = Number(metadata.size ?? 0);
      if (Number.isFinite(declaredSize) && declaredSize > maxBytes) {
        throw new ImageValidationError(
          "Image exceeds the maximum allowed size of 5 MB.",
          413,
          "oversized"
        );
      }

      const contentType = (metadata.contentType || "").split(";")[0].trim().toLowerCase();
      if (!isAllowedMimeType(contentType)) {
        throw new ImageValidationError(
          "Unsupported image MIME type in storage.",
          400,
          "invalid_mime"
        );
      }

      const [buffer] = await Promise.race([file.download(), timer]);
      if (buffer.byteLength === 0 || buffer.byteLength > maxBytes) {
        throw new ImageValidationError(
          "Image exceeds the maximum allowed size of 5 MB.",
          413,
          "oversized"
        );
      }
      if (!hasValidImageMagicBytes(buffer, contentType)) {
        throw new ImageValidationError(
          "Stored image content does not match declared MIME type.",
          400,
          "invalid_mime"
        );
      }

      return {
        inlineData: {
          mimeType: contentType,
          data: buffer.toString("base64"),
        },
      };
    }
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(trimmed);
  } catch {
    throw new ImageValidationError(
      "Invalid image URL.",
      400,
      "invalid_url"
    );
  }

  if (parsedUrl.protocol !== "https:") {
    throw new ImageValidationError(
      "Only HTTPS image URLs from trusted storage origins are allowed.",
      400,
      "untrusted_origin"
    );
  }

  if (parsedUrl.username || parsedUrl.password) {
    throw new ImageValidationError(
      "Image URLs with embedded credentials are rejected.",
      400,
      "untrusted_origin"
    );
  }

  if (parsedUrl.port && parsedUrl.port !== "443") {
    throw new ImageValidationError(
      "Unexpected port in image URL.",
      400,
      "untrusted_origin"
    );
  }

  if (isDisallowedHostname(parsedUrl.hostname)) {
    throw new ImageValidationError(
      "Disallowed image host.",
      400,
      "untrusted_origin"
    );
  }

  const trustedOrigins = getTrustedOriginsFromEnv(deps.trustedOrigins);
  if (!trustedOrigins.has(parsedUrl.origin)) {
    throw new ImageValidationError(
      "Image origin is not in the trusted storage allowlist.",
      400,
      "untrusted_origin"
    );
  }

  const lookupFn =
    deps.lookupHost ??
    ((hostname: string) => dns.lookup(hostname, { all: true }));

  let resolvedAddresses: Array<{ address: string }>;
  try {
    resolvedAddresses = await lookupFn(parsedUrl.hostname);
  } catch {
    throw new ImageValidationError(
      "Could not resolve trusted image host.",
      400,
      "fetch_failed"
    );
  }

  if (
    resolvedAddresses.length === 0 ||
    resolvedAddresses.some((entry) => isPrivateOrReservedIp(entry.address))
  ) {
    throw new ImageValidationError(
      "Image host resolved to a disallowed IP address.",
      400,
      "untrusted_origin"
    );
  }

  const fetchImpl = deps.fetchFn ?? fetch;
  let response: Response;
  try {
    response = await fetchImpl(parsedUrl.toString(), {
      method: "GET",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError")
    ) {
      throw new ImageValidationError(
        "Timed out fetching image.",
        504,
        "timeout"
      );
    }
    throw new ImageValidationError(
      "Failed to fetch image from trusted storage.",
      502,
      "fetch_failed"
    );
  }

  if (!response.ok) {
    throw new ImageValidationError(
      `Failed to fetch image (${response.status}).`,
      502,
      "fetch_failed"
    );
  }

  const contentLengthHeader = response.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      throw new ImageValidationError(
        "Image exceeds the maximum allowed size of 5 MB.",
        413,
        "oversized"
      );
    }
  }

  const rawContentType = response.headers.get("content-type") || "";
  const mimeType = rawContentType.split(";")[0].trim().toLowerCase();
  if (!isAllowedMimeType(mimeType)) {
    throw new ImageValidationError(
      "Unsupported image MIME type. Allowed: image/jpeg, image/png, image/webp.",
      400,
      "invalid_mime"
    );
  }

  const buffer = await readResponseWithLimit(response, maxBytes);
  if (buffer.byteLength === 0) {
    throw new ImageValidationError(
      "Fetched image is empty.",
      400,
      "fetch_failed"
    );
  }
  if (!hasValidImageMagicBytes(buffer, mimeType)) {
    throw new ImageValidationError(
      "Image content does not match declared MIME type.",
      400,
      "invalid_mime"
    );
  }

  return {
    inlineData: {
      mimeType,
      data: buffer.toString("base64"),
    },
  };
}
