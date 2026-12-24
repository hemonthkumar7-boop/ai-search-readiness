import fs from "fs";

const API_KEY = process.env.GEMINI_API_KEY;
const SITE_DOMAIN = ["https://ai-search-readiness", "pages", "dev"].join(".");
const SITEMAP_NS = ["http://www", "sitemaps", "org/schemas/sitemap/0.9"].join(".");
const host = ["generativelanguage", "googleapis", "com"].join(".");
const cfHost = ["static", "cloudflareinsights", "com"].join(".");
const adHost = "bauval.org";

const MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
  "gemini-3-flash-preview"
];

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function askGeminiJson(prompt) {
  let lastError = "Unknown Gemini API error";
  for (const model of MODELS) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      const endpoint = `https://${host}/v1beta/models/${model}:generateContent?key=${API_KEY}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" }
        })
      });
      const data = await res.json();
      if (res.ok) {
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed[0] : parsed;
      }
      lastError = data?.error?.message || `HTTP ${res.status}`;
      await sleep(15000);
    }
  }
  throw new Error(lastError);
}

const existingFiles = fs.readdirSync(".").filter(f => f.endsWith(".html"));
const nonToolFiles = new Set(["index.html", "about.html", "contact.html", "privacy-policy.html"]);

function rebuildSitemap(files) {
  const urls = files.map(f => {
    const path = f === "index.html" ? "/" : "/" + f;
    return `  <url><loc>${SITE_DOMAIN}${path}</loc></url>`;
  }).join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="${SITEMAP_NS}">\n${urls}\n</urlset>\n`;
  fs.writeFileSync("sitemap.xml", xml);
}

function buildRelatedLinksHtml(files, currentSlug) {
  const slugs = files.filter(f => !nonToolFiles.has(f) && f !== currentSlug).slice(-6);
  return slugs.map(slug => {
    const label = slug.replace(".html", "").replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());
    return `<a class="card" href="/${slug}"><h3>${label}</h3><p>Check AI-Search readiness &amp; generate llms.txt</p></a>`;
  }).join("\n        ");
}

// STEP 1: Generate new industry-specific AI-Search / llms.txt landing page
const page = await askGeminiJson(`You are a Generative Engine Optimization (GEO) & AI-Search product builder. Existing pages: ${existingFiles.join(", ")}.
Create ONE brand-new, high-search-intent industry landing page for an llms.txt & AI-Search Readiness Scanner (e.g., Shopify E-Commerce Stores, Dental & Medical Clinics, Real Estate Agencies, SaaS Startups, Restaurants & Cafes, Coaching Institutes, Travel Agencies, Chartered Accountants, Digital Marketing Agencies).
Return a single JSON object (NOT an array) with these exact keys:
{
  "slug": "llms-txt-generator-for-[industry].html",
  "title": "Free llms.txt Generator for [Industry] (AI Search Audit 2026)",
  "metaDescription": "140-char SEO description",
  "h1": "Free llms.txt Generator for [Industry]",
  "industry": "[Industry]",
  "cardTitle": "For [Industry]",
  "cardDesc": "One short sentence for homepage card",
  "subtitle": "One sentence explaining how AI search (ChatGPT, Gemini, Perplexity) discovers [Industry] websites.",
  "placeholder": "e.g., https://your-[industry]-site.com",
  "seoHeading": "Why [Industry] Websites Need /llms.txt in 2026",
  "seoParagraph": "Helpful 90-word factual guide explaining how AI assistants recommend [Industry] businesses.",
  "bullets": ["Benefit 1", "Benefit 2", "Benefit 3"]
}`);

if (!page || !page.slug || !page.slug.endsWith(".html") || existingFiles.includes(page.slug)) {
  fs.writeFileSync("audit_result.json", JSON.stringify({ status: "FAIL", reason: "Duplicate or invalid filename: " + (page?.slug || "empty") }));
  process.exit(0);
}

// STEP 2: Strict AI Quality & Fact-Check Gate
const audit = await askGeminiJson(`Audit this generated GEO/llms.txt tool metadata for accuracy, clarity, and zero leftover bracket placeholders like [Industry].
JSON: ${JSON.stringify(page)}
Return ONLY a single JSON object: {"status": "PASS", "score": 98, "reason": "1-sentence audit summary"}`);

if (!audit || audit.status !== "PASS" || Number(audit.score) < 95) {
  fs.writeFileSync("audit_result.json", JSON.stringify({ status: "FAIL", title: page.h1, slug: page.slug, reason: audit?.reason || "Score below 95" }));
  process.exit(0);
}

const relatedLinks = buildRelatedLinksHtml(existingFiles, page.slug);

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${page.title}</title>
  <meta name="description" content="${page.metaDescription}" />
  <link rel="stylesheet" href="/assets/style.css" />
</head>
<body>
  <header>
    <a class="brand" href="/">⚡ AI-Search Readiness</a>
    <nav>
      <a href="/">Live Scanner</a>
      <a href="/#how-it-works">What is llms.txt?</a>
    </nav>
  </header>

  <main>
    <h1>${page.h1}</h1>
    <p class="subtitle">${page.subtitle}</p>

    <div style="overflow-x:auto; text-align:center; margin:16px 0;">
      <script>
        atOptions = {
          'key' : '7642936327516b17373b989ef5cf8139',
          'format' : 'iframe',
          'height' : 90,
          'width' : 728,
          'params' : {}
        };
      </script>
      <script data-cfasync="false" src="https://${adHost}/22/7642936327516b17373b989ef5cf8139"></script>
    </div>

    <div class="scanner-box">
      <label for="site-url"><strong>Enter Your ${page.industry} Website URL:</strong></label>
      <div class="input-row">
        <input type="text" id="site-url" placeholder="${page.placeholder}" />
        <button id="scan-btn" onclick="runAiScan('${page.industry.replace(/'/g, "\\'")}')">Scan &amp; Generate llms.txt</button>
      </div>

      <div id="result-box">
        <div class="score-banner">
          <div class="score-circle" id="score-value">--</div>
          <div>
            <strong>AI-Search Readiness Score (out of 100)</strong>
            <p id="score-summary" style="margin:4px 0 0 0; color:#cbd5e1;"></p>
          </div>
        </div>

        <div class="ad-slot" id="ad-result">
          <script async fetchpriority="high" data-cfasync="false" src="https://${adHost}/21/b55a4361f1ffa76e9013adc84a704129"></script>
          <div id="container-b55a4361f1ffa76e9013adc84a704129"></div>
        </div>

        <h3>1. Your Verified <code>/llms.txt</code> File</h3>
        <textarea id="llms-output" rows="10"></textarea>
        <button class="secondary" id="copy-llms" onclick="copyBox('llms-output', 'copy-llms')">Copy llms.txt</button>
        <button class="secondary" onclick="downloadFile('llms-output', 'llms.txt')">Download llms.txt</button>

        <h3 style="margin-top:22px;">2. AI-Crawler Friendly <code>/robots.txt</code></h3>
        <textarea id="robots-output" rows="7"></textarea>
        <button class="secondary" id="copy-robots" onclick="copyBox('robots-output', 'copy-robots')">Copy robots.txt</button>
        <button class="secondary" onclick="downloadFile('robots-output', 'robots.txt')">Download robots.txt</button>
      </div>
    </div>

    <section class="seo-section">
      <h2>${page.seoHeading}</h2>
      <p>${page.seoParagraph}</p>
      <ul>
        ${page.bullets.map(b => `<li>${b}</li>`).join("\n        ")}
      </ul>
    </section>

    <section class="seo-section">
      <h3>More Industry AI-Search Scanners</h3>
      <div class="grid">
        ${relatedLinks}
      </div>
    </section>
  </main>

  <footer>
    <a href="/">Home</a> &bull;
    <a href="/about.html">About</a> &bull;
    <a href="/contact.html">Contact</a> &bull;
    <a href="/privacy-policy.html">Privacy Policy</a>
  </footer>

  <script src="/assets/app.js"></script>
  <script type="module" src="https://${cfHost}/beacon.min.js" data-cf-beacon='{"token": "0c487da12dce4f45bac680155355509c"}'></script>
</body>
</html>
`;

fs.writeFileSync(page.slug, html);

let indexHtml = fs.readFileSync("index.html", "utf8");
const newCard = `      <a class="card" href="/${page.slug}">
        <h3>${page.cardTitle}</h3>
        <p>${page.cardDesc}</p>
      </a>\n    </div>`;
indexHtml = indexHtml.replace("    </div>", newCard);
fs.writeFileSync("index.html", indexHtml);

const allPages = [...existingFiles, page.slug];
rebuildSitemap(allPages);

fs.writeFileSync("audit_result.json", JSON.stringify({
  status: "PASS",
  title: page.h1,
  slug: page.slug,
  totalPages: allPages.filter(f => !nonToolFiles.has(f)).length,
  reason: audit.reason
}));
