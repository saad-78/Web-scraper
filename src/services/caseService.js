import { Case } from '../models/Case.js';

/**
 * Given scraped cases, return only those that are not yet in DB.
 */
export async function filterNewCases(scrapedCases) {
  if (!scrapedCases.length) return [];

  const docIds = scrapedCases.map(c => c.docId);

  const existing = await Case.find({ docId: { $in: docIds } })
    .select('docId')
    .lean();

  const existingSet = new Set(existing.map(e => e.docId));

  const newOnes = scrapedCases.filter(c => !existingSet.has(c.docId));
  return newOnes;
}

/**
 * Persist new cases into MongoDB, ignoring duplicates (race-safe with unique index).
 */
export async function saveNewCases(cases) {
  if (!cases.length) return [];

  try {
    const inserted = await Case.insertMany(cases, { ordered: false });
    return inserted;
  } catch (err) {
    // ordered: false means it will insert valid docs even if some fail unique constraint
    console.warn('Some cases may already exist, ignoring duplicates.');
    return [];
  }
}
