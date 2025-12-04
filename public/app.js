const form = document.getElementById('search-form');
const queryInput = document.getElementById('query');
const limitInput = document.getElementById('limit');
const submitBtn = document.getElementById('submit-btn');
const btnText = submitBtn.querySelector('.btn-text');
const spinner = document.getElementById('spinner');

const resultsSection = document.getElementById('results-section');
const badgesContainer = document.getElementById('badges');
const statusMessage = document.getElementById('status-message');
const resultsList = document.getElementById('results-list');

const queryError = document.getElementById('query-error');
const limitError = document.getElementById('limit-error');

// Inline validation
function validateQuery() {
  const value = queryInput.value.trim();
  if (!value) {
    queryInput.classList.add('invalid');
    queryError.textContent = 'Please enter a search query';
    return false;
  }
  queryInput.classList.remove('invalid');
  queryError.textContent = '';
  return true;
}

function validateLimit() {
  const value = parseInt(limitInput.value, 10);
  if (isNaN(value) || value < 1 || value > 100) {
    limitInput.classList.add('invalid');
    limitError.textContent = 'Must be between 1 and 100';
    return false;
  }
  limitInput.classList.remove('invalid');
  limitError.textContent = '';
  return true;
}

queryInput.addEventListener('blur', validateQuery);
queryInput.addEventListener('input', () => {
  if (queryError.textContent) validateQuery();
});

limitInput.addEventListener('blur', validateLimit);
limitInput.addEventListener('input', () => {
  if (limitError.textContent) validateLimit();
});

// Form submission
form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const isQueryValid = validateQuery();
  const isLimitValid = validateLimit();

  if (!isQueryValid || !isLimitValid) {
    return;
  }

  const query = queryInput.value.trim();
  const limit = limitInput.value;

  // Loading state
  submitBtn.disabled = true;
  btnText.textContent = 'Searching...';
  spinner.hidden = false;

  resultsSection.hidden = false;
  badgesContainer.innerHTML = '';
  statusMessage.className = 'status-message loading';
  statusMessage.textContent = 'Fetching data from backend...';
  resultsList.innerHTML = '';

  try {
    const url = new URL('/api/search', window.location.origin);
    url.searchParams.set('query', query);
    url.searchParams.set('limit', limit);

    const res = await fetch(url.toString());

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `Request failed with status ${res.status}`);
    }

    const data = await res.json();

    // Render badges
    renderBadges(data);

    // Render status message
    renderStatusMessage(data);

    // Render results
    if (data.cases && data.cases.length > 0) {
      renderResults(data.cases);
    } else {
      resultsList.innerHTML = '<li style="padding: 16px; color: #6b7280;">No results to display</li>';
    }
  } catch (err) {
    console.error(err);
    statusMessage.className = 'status-message warning';
    statusMessage.textContent = `Error: ${err.message}`;
    badgesContainer.innerHTML = '';
    resultsList.innerHTML = '';
  } finally {
    submitBtn.disabled = false;
    btnText.textContent = 'Search Cases';
    spinner.hidden = true;
  }
});

function renderBadges(data) {
  const { newCount, scrapedCount } = data;
  const existingCount = scrapedCount - newCount;

  badgesContainer.innerHTML = `
    <span class="badge badge--new">New: ${newCount}</span>
    <span class="badge badge--existing">Already known: ${existingCount}</span>
    <span class="badge badge--total">Scraped: ${scrapedCount}</span>
  `;
}

function renderStatusMessage(data) {
  const { scrapedCount, newCount } = data;

  if (scrapedCount === 0) {
    statusMessage.className = 'status-message warning';
    statusMessage.textContent = 'No results found for this query.';
  } else if (newCount === 0) {
    statusMessage.className = 'status-message info';
    statusMessage.textContent = 'All scraped cases already exist in the database.';
  } else {
    statusMessage.className = 'status-message info';
    statusMessage.textContent = `Found ${newCount} new case(s) ready for scraping.`;
  }
}

function renderResults(cases) {
  resultsList.innerHTML = '';

  cases.forEach((c) => {
    const li = document.createElement('li');

    const link = document.createElement('a');
    link.href = c.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className = 'result-item';

    const title = document.createElement('div');
    title.className = 'result-title';
    title.innerHTML = `
      <span>${c.court || 'Court'} – ${c.docId}</span>
      <span class="external-icon">↗</span>
    `;

    const meta = document.createElement('div');
    meta.className = 'result-meta';

    const metaText = [];
    if (c.title && c.title !== 'Full Document') metaText.push(c.title);
    if (c.decisionDate) metaText.push(c.decisionDate);
    meta.textContent = metaText.join(' · ');

    link.appendChild(title);
    link.appendChild(meta);
    li.appendChild(link);
    resultsList.appendChild(li);
  });
}
