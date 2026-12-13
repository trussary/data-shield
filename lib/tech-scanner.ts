import { VendorLegalRecord } from "./types";
import { VENDOR_LEGAL_DB } from "./vendor-legal-db";

export interface DetectedVendorMatch {
  vendor: VendorLegalRecord;
  evidence: string[];
  confidence: "high" | "medium";
}

interface VendorSignature {
  vendorId: string;
  packages: string[];
  envKeys: string[];
  htmlPatterns: RegExp[];
  headerPatterns?: { header: string; pattern: RegExp }[];
}

export const VENDOR_DPA_URLS: Record<string, string> = {
  "aws-sg": "https://aws.amazon.com/compliance/data-privacy-faq/",
  "gcp-sg": "https://cloud.google.com/terms/data-processing-addendum",
  "azure-sg": "https://www.microsoft.com/licensing/docs/view/Microsoft-Products-and-Services-Data-Protection-Addendum-DPA",
  vercel: "https://vercel.com/legal/dpa",
  cloudflare: "https://www.cloudflare.com/cloudflare-customer-dpa/",
  "cloudflare-r2": "https://www.cloudflare.com/cloudflare-customer-dpa/",
  supabase: "https://supabase.com/legal/dpa",
  "mongodb-atlas": "https://www.mongodb.com/legal/dpa",
  firebase: "https://firebase.google.com/terms/data-processing-terms",
  "upstash-redis": "https://upstash.com/trust/dpa.pdf",
  openai: "https://openai.com/policies/data-processing-addendum/",
  anthropic: "https://www.anthropic.com/legal/data-processing-addendum",
  "gemini-api": "https://cloud.google.com/terms/data-processing-addendum",
  "meta-pixel": "https://www.facebook.com/legal/terms/dataprocessing",
  "tiktok-shop": "https://ads.tiktok.com/i18n/official/policy/jurisdiction-specific-terms",
  ga4: "https://business.safety.google/adsprocessorterms/",
  sentry: "https://sentry.io/legal/dpa/",
  stripe: "https://stripe.com/legal/dpa",
  sendgrid: "https://www.twilio.com/en-us/legal/data-protection-addendum",
  resend: "https://resend.com/legal/dpa",
  hubspot: "https://legal.hubspot.com/dpa",
  "google-workspace": "https://workspace.google.com/terms/dpa_terms.html",
  salesforce: "https://www.salesforce.com/company/legal/agreements/",
  slack: "https://slack.com/trust/compliance/dpa",
  "microsoft-365": "https://www.microsoft.com/licensing/docs/view/Microsoft-Products-and-Services-Data-Protection-Addendum-DPA",
};

const SIGNATURES: VendorSignature[] = [
  {
    vendorId: "aws-sg",
    packages: ["@aws-sdk/", "aws-sdk", "aws-amplify", "@aws-amplify/"],
    envKeys: ["AWS_ACCESS_KEY", "AWS_REGION", "AWS_S3_", "S3_BUCKET"],
    htmlPatterns: [/amazonaws\.com/i, /cloudfront\.net/i],
    headerPatterns: [
      { header: "server", pattern: /amazons3|cloudfront/i },
      { header: "x-amz-cf-id", pattern: /.+/ },
    ],
  },
  {
    vendorId: "gcp-sg",
    packages: ["@google-cloud/"],
    envKeys: ["GOOGLE_CLOUD_PROJECT", "GCP_PROJECT", "GOOGLE_APPLICATION_CREDENTIALS"],
    htmlPatterns: [/storage\.googleapis\.com/i, /\.run\.app/i],
    headerPatterns: [{ header: "server", pattern: /google frontend|gws/i }],
  },
  {
    vendorId: "azure-sg",
    packages: ["@azure/"],
    envKeys: ["AZURE_STORAGE_", "AZURE_TENANT_ID", "AZURE_CLIENT_ID"],
    htmlPatterns: [/azurewebsites\.net/i, /blob\.core\.windows\.net/i],
    headerPatterns: [{ header: "x-azure-ref", pattern: /.+/ }],
  },
  {
    vendorId: "vercel",
    packages: ["@vercel/", "vercel"],
    envKeys: ["VERCEL_URL", "VERCEL_ENV", "VERCEL_OIDC_TOKEN"],
    htmlPatterns: [/vercel-insights\.com/i, /vercel\.app/i, /_vercel\/insights/i],
    headerPatterns: [
      { header: "x-vercel-id", pattern: /.+/ },
      { header: "server", pattern: /vercel/i },
    ],
  },
  {
    vendorId: "cloudflare",
    packages: ["wrangler", "@cloudflare/"],
    envKeys: ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID", "CF_"],
    htmlPatterns: [/cloudflareinsights\.com/i, /challenges\.cloudflare\.com/i, /cdn-cgi\//i],
    headerPatterns: [
      { header: "cf-ray", pattern: /.+/ },
      { header: "server", pattern: /cloudflare/i },
    ],
  },
  {
    vendorId: "cloudflare-r2",
    packages: ["@cloudflare/workers-types"],
    envKeys: ["R2_BUCKET", "R2_ACCESS_KEY", "CLOUDFLARE_R2"],
    htmlPatterns: [/r2\.cloudflarestorage\.com/i, /r2\.dev/i],
  },
  {
    vendorId: "supabase",
    packages: ["@supabase/supabase-js", "@supabase/ssr", "@supabase/auth-helpers"],
    envKeys: ["SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_ANON_KEY"],
    htmlPatterns: [/supabase\.co/i],
  },
  {
    vendorId: "mongodb-atlas",
    packages: ["mongodb", "mongoose"],
    envKeys: ["MONGODB_URI", "MONGO_URL", "ATLAS_URI"],
    htmlPatterns: [/mongodb\.net/i],
  },
  {
    vendorId: "firebase",
    packages: ["firebase", "firebase-admin", "@firebase/"],
    envKeys: ["FIREBASE_API_KEY", "NEXT_PUBLIC_FIREBASE_", "FIREBASE_PROJECT_ID"],
    htmlPatterns: [/firebaseapp\.com/i, /firebaseio\.com/i, /gstatic\.com\/firebasejs/i],
  },
  {
    vendorId: "upstash-redis",
    packages: ["@upstash/redis", "@upstash/ratelimit"],
    envKeys: ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"],
    htmlPatterns: [/upstash\.io/i],
  },
  {
    vendorId: "openai",
    packages: ["openai", "@ai-sdk/openai"],
    envKeys: ["OPENAI_API_KEY", "OPENAI_ORG"],
    htmlPatterns: [/api\.openai\.com/i],
  },
  {
    vendorId: "anthropic",
    packages: ["@anthropic-ai/sdk", "@ai-sdk/anthropic"],
    envKeys: ["ANTHROPIC_API_KEY"],
    htmlPatterns: [/api\.anthropic\.com/i],
  },
  {
    vendorId: "gemini-api",
    packages: ["@google/genai", "@google/generative-ai", "@ai-sdk/google"],
    envKeys: ["GEMINI_API_KEY", "GOOGLE_GENERATIVE_AI_API_KEY"],
    htmlPatterns: [/generativelanguage\.googleapis\.com/i],
  },
  {
    vendorId: "meta-pixel",
    packages: ["react-facebook-pixel", "facebook-nodejs-business-sdk"],
    envKeys: ["FB_PIXEL_ID", "META_PIXEL_ID", "NEXT_PUBLIC_META_PIXEL", "FACEBOOK_CAPI"],
    htmlPatterns: [/connect\.facebook\.net\/.*\/fbevents\.js/i, /fbq\s*\(\s*['"]init['"]/i],
  },
  {
    vendorId: "tiktok-shop",
    packages: ["tiktok-pixel"],
    envKeys: ["TIKTOK_PIXEL_ID", "TIKTOK_SHOP_APP_KEY", "TIKTOK_ACCESS_TOKEN"],
    htmlPatterns: [/analytics\.tiktok\.com/i, /ttq\.load\s*\(/i],
  },
  {
    vendorId: "ga4",
    packages: ["react-ga4", "@next/third-parties", "ga-gtag"],
    envKeys: ["GA_MEASUREMENT_ID", "NEXT_PUBLIC_GA_ID", "GTM_ID"],
    htmlPatterns: [/googletagmanager\.com\/gtag\/js/i, /googletagmanager\.com\/gtm\.js/i, /gtag\s*\(\s*['"]config['"]\s*,\s*['"]G-/i],
  },
  {
    vendorId: "sentry",
    packages: ["@sentry/nextjs", "@sentry/react", "@sentry/node", "sentry-sdk"],
    envKeys: ["SENTRY_DSN", "NEXT_PUBLIC_SENTRY_DSN", "SENTRY_AUTH_TOKEN"],
    htmlPatterns: [/sentry\.io/i, /browser\.sentry-cdn\.com/i],
  },
  {
    vendorId: "stripe",
    packages: ["stripe", "@stripe/stripe-js", "@stripe/react-stripe-js"],
    envKeys: ["STRIPE_SECRET_KEY", "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "STRIPE_WEBHOOK_SECRET"],
    htmlPatterns: [/js\.stripe\.com/i, /checkout\.stripe\.com/i],
  },
  {
    vendorId: "vnpay",
    packages: ["vnpay", "vn-payments"],
    envKeys: ["VNPAY_TMN_CODE", "VNPAY_HASH_SECRET", "VNP_TMNCODE"],
    htmlPatterns: [/vnpayment\.vn/i, /vnpay\.vn/i],
  },
  {
    vendorId: "momo",
    packages: ["momo-payment"],
    envKeys: ["MOMO_PARTNER_CODE", "MOMO_ACCESS_KEY", "MOMO_SECRET_KEY"],
    htmlPatterns: [/payment\.momo\.vn/i, /test-payment\.momo\.vn/i],
  },
  {
    vendorId: "zalo-zns",
    packages: ["zmp-sdk", "zalo-oa"],
    envKeys: ["ZALO_OA_SECRET", "ZALO_APP_ID", "ZNS_ACCESS_TOKEN"],
    htmlPatterns: [/sp\.zalo\.me/i, /oa\.zalo\.me/i, /chat-plugin\.zalo\.me/i],
  },
  {
    vendorId: "sendgrid",
    packages: ["@sendgrid/mail", "@sendgrid/client", "twilio"],
    envKeys: ["SENDGRID_API_KEY", "TWILIO_ACCOUNT_SID"],
    htmlPatterns: [/sendgrid\.net/i],
  },
  {
    vendorId: "resend",
    packages: ["resend"],
    envKeys: ["RESEND_API_KEY"],
    htmlPatterns: [/api\.resend\.com/i],
  },
  {
    vendorId: "hubspot",
    packages: ["@hubspot/api-client"],
    envKeys: ["HUBSPOT_ACCESS_TOKEN", "HUBSPOT_API_KEY"],
    htmlPatterns: [/js\.hs-scripts\.com/i, /js\.hsforms\.net/i, /hs-analytics\.net/i],
  },
  {
    vendorId: "salesforce",
    packages: ["jsforce"],
    envKeys: ["SALESFORCE_CLIENT_ID", "SF_USERNAME"],
    htmlPatterns: [/salesforce\.com/i, /force\.com/i],
  },
  {
    vendorId: "slack",
    packages: ["@slack/web-api", "@slack/bolt"],
    envKeys: ["SLACK_BOT_TOKEN", "SLACK_WEBHOOK_URL"],
    htmlPatterns: [/hooks\.slack\.com/i],
  },
  {
    vendorId: "ghn",
    packages: ["giaohangnhanh"],
    envKeys: ["GHN_TOKEN", "GHN_SHOP_ID"],
    htmlPatterns: [/online-gateway\.ghn\.vn/i],
  },
  {
    vendorId: "ghtk",
    packages: ["ghtk"],
    envKeys: ["GHTK_TOKEN", "GHTK_API_KEY"],
    htmlPatterns: [/services\.giaohangtietkiem\.vn/i],
  },
  {
    vendorId: "viettel-post",
    packages: ["viettelpost"],
    envKeys: ["VIETTELPOST_TOKEN", "VTP_TOKEN"],
    htmlPatterns: [/partner\.viettelpost\.vn/i],
  },
];

export function detectVendorsFromText(rawText: string): DetectedVendorMatch[] {
  const matches = new Map<string, { evidence: Set<string>; confidence: "high" | "medium" }>();
  const addMatch = (vendorId: string, reason: string, confidence: "high" | "medium") => {
    const existing = matches.get(vendorId);
    if (existing) {
      existing.evidence.add(reason);
      if (confidence === "high") existing.confidence = "high";
    } else {
      matches.set(vendorId, { evidence: new Set([reason]), confidence });
    }
  };

  // Try parsing as JSON (e.g. package.json)
  let pkgKeys: string[] = [];
  try {
    const parsed = JSON.parse(rawText) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    if (parsed && (parsed.dependencies || parsed.devDependencies)) {
      pkgKeys = [
        ...Object.keys(parsed.dependencies ?? {}),
        ...Object.keys(parsed.devDependencies ?? {}),
      ];
    }
  } catch {
    // Not JSON — fall back to plain text / .env / HTML scanning
  }

  for (const sig of SIGNATURES) {
    // 1. Check package.json keys
    for (const pkg of pkgKeys) {
      const matchedPkg = sig.packages.find((p) =>
        p.endsWith("/") ? pkg.startsWith(p) : pkg === p || pkg.startsWith(`${p}/`)
      );
      if (matchedPkg) {
        addMatch(sig.vendorId, `Package: ${pkg}`, "high");
      }
    }

    // 2. Check plain text packages (e.g. requirements.txt or pasted snippet)
    if (pkgKeys.length === 0) {
      for (const p of sig.packages) {
        if (rawText.toLowerCase().includes(p.toLowerCase())) {
          addMatch(sig.vendorId, `SDK: ${p}`, "medium");
        }
      }
    }

    // 3. Check ENV variable names
    for (const envKey of sig.envKeys) {
      if (rawText.includes(envKey)) {
        addMatch(sig.vendorId, `ENV: ${envKey}`, "high");
      }
    }

    // 4. Check HTML / script patterns
    for (const regex of sig.htmlPatterns) {
      if (regex.test(rawText)) {
        addMatch(sig.vendorId, `Script/URL khớp mẫu`, "high");
      }
    }
  }

  const results: DetectedVendorMatch[] = [];
  for (const [vendorId, info] of matches.entries()) {
    const vendor = VENDOR_LEGAL_DB.find((v) => v.id === vendorId);
    if (vendor) {
      results.push({
        vendor,
        evidence: Array.from(info.evidence).slice(0, 3),
        confidence: info.confidence,
      });
    }
  }
  return results;
}

export function detectVendorsFromResponse(
  html: string,
  headers: Record<string, string>
): DetectedVendorMatch[] {
  const byId = new Map<string, DetectedVendorMatch>();

  const addEvidence = (vendorId: string, label: string) => {
    const existing = byId.get(vendorId);
    if (existing) {
      if (!existing.evidence.includes(label)) existing.evidence.push(label);
    } else {
      const vendor = VENDOR_LEGAL_DB.find((v) => v.id === vendorId);
      if (vendor) {
        byId.set(vendorId, {
          vendor,
          evidence: [label],
          confidence: "high",
        });
      }
    }
  };

  for (const sig of SIGNATURES) {
    // Strictly match real script domains/URLs in HTML (never plain prose words)
    for (const regex of sig.htmlPatterns) {
      if (regex.test(html)) {
        addEvidence(sig.vendorId, "Script/Domain nhúng trong HTML");
      }
    }

    // Match authoritative HTTP response headers
    if (sig.headerPatterns) {
      for (const hp of sig.headerPatterns) {
        const val = headers[hp.header.toLowerCase()];
        if (val && hp.pattern.test(val)) {
          addEvidence(sig.vendorId, `HTTP Header: ${hp.header}`);
        }
      }
    }
  }

  return Array.from(byId.values());
}

export const SAMPLE_PACKAGE_JSON = `{
  "name": "vn-saas-commerce-app",
  "dependencies": {
    "next": "^15.3.0",
    "@supabase/supabase-js": "^2.49.0",
    "@aws-sdk/client-s3": "^3.700.0",
    "openai": "^4.80.0",
    "stripe": "^17.5.0",
    "resend": "^4.1.0",
    "@sentry/nextjs": "^9.0.0",
    "@upstash/redis": "^1.34.0"
  }
}`;
