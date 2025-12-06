import { Case } from '../models/Case.js';

/**
 * Given scraped cases, return only those that are not yet in DB.
 * (kept for backwards compatibility if you still call it anywhere)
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
    console.warn('Some cases may already exist, ignoring duplicates.');
    return [];
  }
}

/**
 * Given scraped cases, split into:
 * - newCases: not in DB
 * - existingCases: already in DB
 */
export async function splitNewAndExisting(scrapedCases) {
  if (!scrapedCases.length) return { newCases: [], existingCases: [] };

  const docIds = scrapedCases.map(c => c.docId);

  const existing = await Case.find({ docId: { $in: docIds } })
    .select('docId url court title decisionDate scraped createdAt')
    .lean();

  const existingById = new Map(existing.map(e => [e.docId, e]));

  const newCases = [];
  const existingCases = [];

  for (const c of scrapedCases) {
    if (existingById.has(c.docId)) {
      // use DB version for existing cases
      existingCases.push(existingById.get(c.docId));
    } else {
      newCases.push(c);
    }
  }

  return { newCases, existingCases };
}
