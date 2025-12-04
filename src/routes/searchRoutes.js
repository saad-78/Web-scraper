import express from 'express';
import { fetchCasesForQuery } from '../services/scraperService.js';
import { filterNewCases, saveNewCases } from '../services/caseService.js';

const router = express.Router();

/**
 * GET /api/search?query=anticipatory%20bail&limit=20
 *
 * Returns only NEW SC/HC case links not present in MongoDB.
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
    limit = Math.min(limit, 100);

    const scrapedCases = await fetchCasesForQuery(query, limit);
    const newCases = await filterNewCases(scrapedCases);

    if (newCases.length) {
      await saveNewCases(newCases);
    }

    return res.json({
      query,
      requestedLimit: limit,
      scrapedCount: scrapedCases.length,
      newCount: newCases.length,
      cases: newCases,
    });
  } catch (err) {
    console.error('Error in /api/search:', err.message);
    return res.status(500).json({ error: 'Internal server error.' });
  }
});

export default router;
