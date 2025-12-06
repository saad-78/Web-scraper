import express from 'express';
import { fetchCasesForQuery } from '../services/scraperService.js';
import { splitNewAndExisting, saveNewCases } from '../services/caseService.js';

const router = express.Router();

/**
 * GET /api/search?query=...&limit=20
 *
 * Returns:
 * - up to `limit` NEW SC/HC case links first
 * - then all already-known matching cases appended after
 */
router.get('/search', async (req, res) => {
  try {
    const query = (req.query.query || '').trim();
    const limitRaw = req.query.limit || '20';

    if (!query) {
      return res.status(400).json({ error: 'Query parameter "query" is required.' });
    }

    let limit = parseInt(limitRaw, 10);
    if (Number.isNaN(limit) || limit <= 0) {
      limit = 20;
    }

    // scrape more than `limit` so we have room to find enough new ones
    const scrapeTarget = limit * 5;
    const scrapedCases = await fetchCasesForQuery(query, scrapeTarget);

    const { newCases, existingCases } = await splitNewAndExisting(scrapedCases);

    // only first `limit` new cases for this run
    const newLimited = newCases.slice(0, limit);

    if (newLimited.length) {
      await saveNewCases(newLimited);
    }

    // final list: new (up to limit) then existing
    const orderedCases = [...newLimited, ...existingCases];
    console.log('RETURNING cases length =', orderedCases.length);


    return res.json({
      query,
      requestedLimit: limit,
      scrapedCount: scrapedCases.length,
      newCount: newLimited.length,
      existingCount: existingCases.length,
      cases: orderedCases,       // ← THIS MUST BE orderedCases
    });
  } catch (err) {
    console.error('Error in /api/search:', err.message);
    return res.status(500).json({ error: 'Internal server error.' });
  }
});


export default router;
