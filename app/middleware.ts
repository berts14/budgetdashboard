import { NextResponse, type NextRequest } from "next/server";

const BASIC_REALM = "Budget";

const securityHeaders: Record<string, string> = {
  "Content-Security-Policy": [
    "default-src 'self'",
    "connect-src 'self'",
    "img-src 'self' data: blob:",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "upgrade-insecure-requests",
  ].join("; "),
  "Referrer-Policy": "same-origin",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Permissions-Policy": "geolocation=(), microphone=(), camera=(), payment=()",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
  "X-DNS-Prefetch-Control": "off",
  "X-Permitted-Cross-Domain-Policies": "none",
};

const getAllowedIps = () =>
  (process.env.APP_ALLOWED_IPS || "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);

const getClientIp = (req: NextRequest) => {
  const xfwd = req.headers.get("x-forwarded-for");
  if (xfwd) return xfwd.split(",")[0].trim();
  const xreal = req.headers.get("x-real-ip");
  if (xreal) return xreal.trim();
  return "";
};

const needsAuth = () => process.env.NODE_ENV !== "development" && !!process.env.APP_PASSWORD;

const checkAuth = (req: NextRequest) => {
  const expected = process.env.APP_PASSWORD;
  if (!expected) return true;
  const header = req.headers.get("authorization");
  if (!header || !header.startsWith("Basic ")) return false;
  try {
    const decoded = Buffer.from(header.slice(6), "base64").toString("utf-8");
    const [, password] = decoded.split(":", 2);
    return password === expected;
  } catch {
    return false;
  }
};

export function middleware(req: NextRequest) {
  // Method allowlist: only what we need for a static app.
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    return new NextResponse("Method Not Allowed", { status: 405 });
  }

  // IP allowlist (comma-separated in APP_ALLOWED_IPS). Empty means allow all.
  const allowedIps = getAllowedIps();
  const clientIp = getClientIp(req);
  if (allowedIps.length && (!clientIp || !allowedIps.includes(clientIp))) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  if (needsAuth() && !checkAuth(req)) {
    return new NextResponse("Auth required", {
      status: 401,
      headers: { "WWW-Authenticate": `Basic realm="${BASIC_REALM}"` },
    });
  }

  const res = NextResponse.next();
  Object.entries(securityHeaders).forEach(([k, v]) => res.headers.set(k, v));
  if (process.env.NODE_ENV !== "development") {
    res.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  }
  return res;
}

export const config = {
  matcher: [
    "/((?!_next/|favicon.ico|manifest.json|icons/|sw\\.js).*)",
  ],
};
