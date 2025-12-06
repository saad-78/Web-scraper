import axios from 'axios';
import * as cheerio from 'cheerio';

/**
 * Build Indian Kanoon search URL for a query and page number.
 */
function buildSearchUrl(query, pageNum = 0) {
  const base = 'https://indiankanoon.org/search/';
  const params = new URLSearchParams({
    formInput: query,
    pagenum: String(pageNum),
  });

  return `${base}?${params.toString()}`;
}

/**
 * Simple court filter: keep only Supreme Court + High Courts.
 */
function isHighOrSupremeCourt(text) {
  if (!text) return false;
  const lower = text.toLowerCase();

  if (lower.includes('supreme court')) return true;
  if (lower.includes('high court')) return true;

  return false;
}

/**
 * Extract case links (doc URLs) for SC/HC from a single search result HTML.
 */
export function extractCasesFromHtml(html) {
  const $ = cheerio.load(html);
  const results = [];

  // IK typically lists results in <a href="/doc/xxxxxx/"> elements with sibling info.
  $('a').each((_, el) => {
    const href = $(el).attr('href');
    if (!href) return;

    // only /doc/ links
    if (!href.startsWith('/doc/')) return;

    const fullUrl = new URL(href, 'https://indiankanoon.org').href;

    // Get surrounding text to infer court
    const parent = $(el).closest('div');
    const textBlock = parent.text().trim();

    if (!isHighOrSupremeCourt(textBlock)) return;

    // Extract docId from /doc/1234567/ format
    const match = href.match(/\/doc\/(\d+)\//);
    if (!match) return;

    const docId = match[1];

    const title = $(el).text().trim();

    // Optional: rough date extraction (IK often shows date near result)
    let decisionDate = null;
    const dateMatch = textBlock.match(/\b\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}\b/);
    if (dateMatch) {
      decisionDate = dateMatch[0];
    }

    results.push({
      docId,
      url: fullUrl,
      title,
      court: extractCourtFromText(textBlock),
      decisionDate,
    });
  });

  // Dedup by docId within this page
  const byId = new Map();
  for (const c of results) {
    if (!byId.has(c.docId)) byId.set(c.docId, c);
  }

  return Array.from(byId.values());
}

/**
 * Extract court name from a block of text (rough heuristic).
 */
function extractCourtFromText(text) {
  if (!text) return null;
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

  for (const line of lines) {
    if (line.toLowerCase().includes('supreme court')) return line;
    if (line.toLowerCase().includes('high court')) return line;
  }

  return null;
}

/**
 * Fetch and aggregate SC/HC cases across multiple pages.
 * We use `limit` as a target for how many unique docs to collect.
 */
export async function fetchCasesForQuery(query, limit) {
  const aggregated = new Map();
  let pageNum = 0;

  // Dynamic pages based on requested limit (~10 results per page).
  const maxPages = Math.ceil(limit / 10) + 5; // small buffer

  while (aggregated.size < limit && pageNum < maxPages) {
    const url = buildSearchUrl(query, pageNum);

    const { data: html } = await axios.get(url, {
      headers: {
        // polite header
        'User-Agent': 'Mozilla/5.0 (compatible; KanoonScraper/1.0)',
      },
      timeout: 15000,
    });

    const pageCases = extractCasesFromHtml(html);

    for (const c of pageCases) {
      if (!aggregated.has(c.docId)) {
        aggregated.set(c.docId, c);
        if (aggregated.size >= limit) break;
      }
    }

    if (pageCases.length === 0) {
      break;
    }

    pageNum += 1;
  }

  return Array.from(aggregated.values());
}
