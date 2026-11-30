export const SSO_SESSION_COOKIE_NAME = "sceleflow_session";
export const SSO_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function getSsoConfig() {
  const casBaseUrl = (
    process.env.SSO_CAS_BASE_URL ?? "https://sso.ui.ac.id/cas2"
  ).replace(/\/+$/, "");
  const appOrigin = (
    process.env.APP_ORIGIN ??
    process.env.CORS_ORIGIN ??
    "http://localhost:5173"
  ).replace(/\/+$/, "");
  const callbackUrl = (
    process.env.SSO_CALLBACK_URL ?? `${appOrigin}/api/auth/sso/callback`
  ).trim();

  return { casBaseUrl, appOrigin, callbackUrl };
}

export function sanitizeNextPath(raw: string | undefined): string {
  if (!raw) return "/";
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\r\n]/.test(trimmed)
  ) {
    return "/";
  }
  return trimmed;
}

export function getInitials(fullName: string, username: string): string {
  const words = fullName
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);

  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  if (words.length === 1 && words[0].length >= 2) {
    return words[0].slice(0, 2).toUpperCase();
  }
  const cleanUser = username.trim();
  if (cleanUser.length >= 2) {
    return cleanUser.slice(0, 2).toUpperCase();
  }
  return "UI";
}

export function buildServiceUrl(callbackBase: string, nextPath: string): string {
  const url = new URL(callbackBase);
  if (nextPath && nextPath !== "/") {
    url.searchParams.set("next", nextPath);
  }
  return url.toString();
}

export function buildSsoLoginUrl(serviceUrl: string): string {
  const { casBaseUrl } = getSsoConfig();
  return `${casBaseUrl}/login?service=${encodeURIComponent(serviceUrl)}`;
}

export function buildSsoLogoutUrl(returnUrl: string): string {
  const { casBaseUrl } = getSsoConfig();
  return `${casBaseUrl}/logout?url=${encodeURIComponent(returnUrl)}`;
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16))
    )
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&amp;/g, "&")
    .trim();
}

function extractXmlTag(xml: string, tagName: string): string | null {
  const pattern = new RegExp(
    `<(?:[a-zA-Z0-9_-]+:)?${tagName}\\b[^>]*>([\\s\\S]*?)<\\/(?:[a-zA-Z0-9_-]+:)?${tagName}>`,
    "i"
  );
  const match = xml.match(pattern);
  if (!match) return null;
  const decoded = decodeXmlEntities(match[1]);
  return decoded.length > 0 ? decoded : null;
}

export type CasValidationResult =
  | {
      ok: true;
      user: string;
      nama: string | null;
      npm: string | null;
      kdOrg: string | null;
      role: string | null;
      faculty: string | null;
      studyProgram: string | null;
    }
  | {
      ok: false;
      code: string;
      message: string;
    };

export function parseCasValidateXml(xml: string): CasValidationResult {
  const failureMatch = xml.match(
    /<(?:[a-zA-Z0-9_-]+:)?authenticationFailure\b([^>]*)>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?authenticationFailure>/i
  );
  if (failureMatch) {
    const codeMatch = failureMatch[1].match(/code=["']([^"']+)["']/i);
    return {
      ok: false,
      code: codeMatch?.[1] ?? "AUTHENTICATION_FAILED",
      message:
        decodeXmlEntities(failureMatch[2]) ||
        "Validasi tiket SSO UI ditolak oleh server CAS.",
    };
  }

  const successBlock = extractXmlTag(xml, "authenticationSuccess");
  if (!successBlock) {
    return {
      ok: false,
      code: "INVALID_RESPONSE",
      message: "Respons XML dari server SSO UI tidak dikenali.",
    };
  }

  const user = extractXmlTag(successBlock, "user");
  if (!user) {
    return {
      ok: false,
      code: "MISSING_USER",
      message: "Username SSO UI tidak ditemukan pada respons CAS.",
    };
  }

  const attributesBlock =
    extractXmlTag(successBlock, "attributes") ?? successBlock;

  return {
    ok: true,
    user,
    nama:
      extractXmlTag(attributesBlock, "nama") ??
      extractXmlTag(attributesBlock, "ldap_cn"),
    npm: extractXmlTag(attributesBlock, "npm"),
    kdOrg: extractXmlTag(attributesBlock, "kd_org"),
    role:
      extractXmlTag(attributesBlock, "peran_user") ??
      extractXmlTag(attributesBlock, "peran"),
    faculty: extractXmlTag(attributesBlock, "fakultas"),
    studyProgram: extractXmlTag(attributesBlock, "study_program"),
  };
}

export async function validateCasTicket(
  ticket: string,
  serviceUrl: string
): Promise<CasValidationResult> {
  const { casBaseUrl } = getSsoConfig();
  const validateUrl = `${casBaseUrl}/serviceValidate?service=${encodeURIComponent(
    serviceUrl
  )}&ticket=${encodeURIComponent(ticket)}`;

  const response = await fetch(validateUrl, {
    method: "GET",
    headers: { Accept: "application/xml, text/xml" },
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    return {
      ok: false,
      code: `HTTP_${response.status}`,
      message: `Server CAS SSO UI mengembalikan status ${response.status}.`,
    };
  }

  const xml = await response.text();
  return parseCasValidateXml(xml);
}

const CAS_DIRECT_TIMEOUT_MS = 8_000;

function extractCookieHeader(headers: Headers): string | null {
  const getSetCookie = (
    headers as Headers & { getSetCookie?: () => string[] }
  ).getSetCookie;

  let rawCookies: string[] = [];
  if (typeof getSetCookie === "function") {
    rawCookies = getSetCookie.call(headers);
  } else {
    const combined = headers.get("set-cookie");
    if (combined) {
      rawCookies = combined.split(/,(?=\s*[A-Za-z0-9_.-]+=)/);
    }
  }

  const pairs = rawCookies
    .map((entry) => entry.split(";")[0]?.trim())
    .filter((pair): pair is string => Boolean(pair && pair.includes("=")));

  return pairs.length > 0 ? pairs.join("; ") : null;
}

function extractHiddenInputValue(html: string, fieldName: string): string | null {
  const inputTags = html.match(/<input\b[^>]*>/gi) ?? [];
  const namePattern = new RegExp(`\\bname=["']${fieldName}["']`, "i");
  for (const tag of inputTags) {
    if (!namePattern.test(tag)) continue;
    const valueMatch = tag.match(/\bvalue=["']([^"']*)["']/i);
    if (valueMatch) {
      return decodeXmlEntities(valueMatch[1]);
    }
  }
  return null;
}

function resolveCasFormAction(
  html: string,
  loginPageUrl: string,
  casBaseUrl: string
): string {
  const formMatch = html.match(/<form\b[^>]*\baction=["']([^"']+)["'][^>]*>/i);
  if (!formMatch?.[1]) {
    return loginPageUrl;
  }

  const rawAction = decodeXmlEntities(formMatch[1]);
  try {
    const baseForResolution = loginPageUrl.endsWith("/")
      ? loginPageUrl
      : `${casBaseUrl}/login`;
    return new URL(rawAction, baseForResolution).toString();
  } catch {
    return loginPageUrl;
  }
}

export async function authenticateSsoUiCredentials(
  username: string,
  password: string,
  serviceUrl: string
): Promise<CasValidationResult | null> {
  const { casBaseUrl } = getSsoConfig();
  const loginUrl = `${casBaseUrl}/login?service=${encodeURIComponent(
    serviceUrl
  )}`;

  try {
    const loginPageRes = await fetch(loginUrl, {
      method: "GET",
      redirect: "manual",
      headers: {
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(CAS_DIRECT_TIMEOUT_MS),
    });

    if (!loginPageRes.ok) {
      return null;
    }

    const html = await loginPageRes.text();
    const lt = extractHiddenInputValue(html, "lt");
    const execution = extractHiddenInputValue(html, "execution");
    if (!lt || !execution) {
      return null;
    }

    const cookieHeader = extractCookieHeader(loginPageRes.headers);
    const postUrl = resolveCasFormAction(html, loginUrl, casBaseUrl);

    const formBody = new URLSearchParams({
      username,
      password,
      lt,
      execution,
      _eventId: "submit",
    });

    const postHeaders: Record<string, string> = {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "text/html,application/xhtml+xml",
    };
    if (cookieHeader) {
      postHeaders.Cookie = cookieHeader;
    }

    const postRes = await fetch(postUrl, {
      method: "POST",
      redirect: "manual",
      headers: postHeaders,
      body: formBody.toString(),
      signal: AbortSignal.timeout(CAS_DIRECT_TIMEOUT_MS),
    });

    if (
      postRes.status === 301 ||
      postRes.status === 302 ||
      postRes.status === 303
    ) {
      const location = postRes.headers.get("location");
      if (!location) return null;

      let ticket: string | null = null;
      try {
        ticket = new URL(location, postUrl).searchParams.get("ticket");
      } catch {
        const match = location.match(/[?&]ticket=([^&#]+)/);
        ticket = match ? decodeURIComponent(match[1]) : null;
      }

      if (!ticket) {
        return null;
      }

      return await validateCasTicket(ticket, serviceUrl);
    }

    if (postRes.status === 200) {
      const postHtml = await postRes.text();
      const hasFailureMarker =
        /<[^>]*\bid=["']msg["'][^>]*\bclass=["'][^"']*\berrors\b/i.test(
          postHtml
        ) ||
        /<div[^>]*\bclass=["'][^"']*\berrors\b/i.test(postHtml) ||
        /authenticationFailure/i.test(postHtml) ||
        /tidak tepat|\bsalah\b|credentials/i.test(postHtml);

      if (hasFailureMarker) {
        return {
          ok: false,
          code: "INVALID_CREDENTIALS",
          message: "Username atau password SSO UI salah.",
        };
      }
    }

    return null;
  } catch {
    return null;
  }
}
