export async function onRequestPost(context) {
  try {
    let { url, industry } = await context.request.json();
    const apiKey = context.env.GEMINI_API_KEY;

    if (!apiKey) {
      return new Response(JSON.stringify({ error: "GEMINI_API_KEY missing in Cloudflare Settings" }), { status: 500 });
    }

    if (!url || !url.trim()) {
      return new Response(JSON.stringify({ error: "Please enter a valid website URL." }), { status: 400 });
    }

    url = url.trim();
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      url = "https://" + url;
    }

    const parsedUrl = new URL(url);
    const origin = parsedUrl.origin;

    // 1. Live crawl homepage + check if /llms.txt already exists
    let pageSnippet = "";
    let hasLlmsTxt = false;

    try {
      const siteRes = await fetch(url, { headers: { "User-Agent": "AI-Search-Readiness-Bot/1.0" } });
      const html = await siteRes.text();
      const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const descMatch = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i);
      const headings = [...html.matchAll(/<h[1-2][^>]*>([\s\S]*?)<\/h[1-2]>/gi)]
        .slice(0, 8)
        .map(m => m[1].replace(/<[^>]+>/g, "").trim())
        .filter(Boolean);
      pageSnippet = `Domain: ${origin}\nTitle: ${titleMatch ? titleMatch[1].trim() : "Unknown"}\nDescription: ${descMatch ? descMatch[1].trim() : "None"}\nKey Headings: ${headings.join(" | ")}`;
    } catch (e) {
      pageSnippet = `Domain: ${origin}\nIndustry Context: ${industry || "General Business Website"}`;
    }

    try {
      const llmsRes = await fetch(`${origin}/llms.txt`);
      const llmsBody = await llmsRes.text();
      if (llmsRes.ok && llmsBody.includes("#") && !llmsBody.includes("<html")) {
        hasLlmsTxt = true;
      }
    } catch (e) {}

    // 2. Ask Gemini AI to score & generate verified llms.txt + robots.txt
    const host = ["generativelanguage", "googleapis", "com"].join(".");
    const models = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3-flash-preview"];

    const prompt = `You are an AI Search & Generative Engine Optimization (GEO) architect.
Analyze this website scan data:
${pageSnippet}
Existing /llms.txt found: ${hasLlmsTxt}
Target Industry: ${industry || "Website"}

Return ONLY a valid JSON object (no markdown fences) with these exact keys:
{
  "score": 55,
  "summary": "2-sentence diagnosis explaining why ChatGPT, Perplexity & Gemini can or cannot cite this site clearly.",
  "llmsTxt": "# Site Name\\n> Concise 1-line summary\\n\\n## Core Pages & Services\\n- [Home](${origin}/): Main overview\\n...",
  "robotsTxt": "User-agent: GPTBot\\nAllow: /\\n\\nUser-agent: Google-Extended\\nAllow: /\\n\\nUser-agent: PerplexityBot\\nAllow: /\\n\\nSitemap: ${origin}/sitemap.xml"
}`;

    let resultJson = null;
    for (const model of models) {
      const endpoint = `https://${host}/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" }
        })
      });
      const data = await res.json();
      if (res.ok && data?.candidates?.[0]?.content?.parts?.[0]?.text) {
        const parsed = JSON.parse(data.candidates[0].content.parts[0].text);
        resultJson = Array.isArray(parsed) ? parsed[0] : parsed;
        break;
      }
    }

    if (!resultJson) {
      throw new Error("AI Scanner temporarily busy. Please try again in 5 seconds.");
    }

    return new Response(JSON.stringify(resultJson), {
      headers: { "Content-Type": "application/json" }
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}
