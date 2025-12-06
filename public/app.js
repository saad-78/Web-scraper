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

const exportCsvBtn = document.getElementById('export-csv');
const exportPdfBtn = document.getElementById('export-pdf');
const copyAllLinksBtn = document.getElementById('copy-all-links');

let lastCases = [];
let lastQuery = '';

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
  if (isNaN(value) || value < 1) {
    limitInput.classList.add('invalid');
    limitError.textContent = 'Must be at least 1';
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

    lastCases = data.cases || [];
    lastQuery = query;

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
    lastCases = [];
  } finally {
    submitBtn.disabled = false;
    btnText.textContent = 'Search Cases';
    spinner.hidden = true;
  }
});

function renderBadges(data) {
  const { newCount, scrapedCount, existingCount } = data;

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
    
    const wrapper = document.createElement('div');
    wrapper.className = 'result-item-wrapper';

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
    if (meta.textContent) link.appendChild(meta);

    // Copy button for individual link
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn-copy-link';
    copyBtn.textContent = 'Copy';
    
    copyBtn.addEventListener('click', async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      try {
        await navigator.clipboard.writeText(c.url);
        copyBtn.textContent = 'Copied!';
        setTimeout(() => {
          copyBtn.textContent = 'Copy';
        }, 2000);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = c.url;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        copyBtn.textContent = 'Copied!';
        setTimeout(() => {
          copyBtn.textContent = 'Copy';
        }, 2000);
      }
    });

    wrapper.appendChild(link);
    wrapper.appendChild(copyBtn);
    li.appendChild(wrapper);
    resultsList.appendChild(li);
  });
}

// Copy all links (line by line)
copyAllLinksBtn.addEventListener('click', async () => {
  if (!lastCases.length) return;
  
  const allUrls = lastCases.map(c => c.url).join('\n');
  
  try {
    await navigator.clipboard.writeText(allUrls);
    copyAllLinksBtn.textContent = 'Copied!';
    setTimeout(() => {
      copyAllLinksBtn.textContent = 'Copy All';
    }, 2000);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = allUrls;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    copyAllLinksBtn.textContent = 'Copied!';
    setTimeout(() => {
      copyAllLinksBtn.textContent = 'Copy All';
    }, 2000);
  }
});

// Export to CSV
function downloadBlob(content, filename, contentType) {
  const blob = new Blob([content], { type: contentType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function casesToCsv(cases) {
  const headers = ['docId', 'url', 'court', 'title', 'decisionDate'];
  const rows = cases.map(c => [
    c.docId || '',
    c.url || '',
    c.court || '',
    c.title || '',
    c.decisionDate || '',
  ]);

  const escape = (value) =>
    `"${String(value).replace(/"/g, '""')}"`;

  const lines = [
    headers.map(escape).join(','),
    ...rows.map(row => row.map(escape).join(',')),
  ];

  return lines.join('\n');
}

exportCsvBtn.addEventListener('click', () => {
  if (!lastCases.length) return;

  const csv = casesToCsv(lastCases);
  const safeQuery = (lastQuery || 'results').replace(/\s+/g, '_');
  downloadBlob(csv, `cases_${safeQuery}.csv`, 'text/csv;charset=utf-8;');
});

// Export to PDF
function casesToPdfHtml(cases, query) {
  const rows = cases
    .map(
      c =>
        `
    <tr>
      <td>${c.docId || ''}</td>
      <td><a href="${c.url}" target="_blank">${c.url}</a></td>
      <td>${c.court || ''}</td>
      <td>${c.title || ''}</td>
      <td>${c.decisionDate || ''}</td>
    </tr>
  `
    )
    .join('');

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: Arial, sans-serif; padding: 20px; color: #333; }
        h1 { margin-bottom: 10px; font-size: 24px; }
        p { margin-bottom: 20px; color: #666; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th { background-color: #2563eb; color: white; padding: 12px; text-align: left; font-weight: bold; font-size: 12px; }
        td { padding: 10px 12px; border-bottom: 1px solid #e5e7eb; font-size: 11px; }
        tr:nth-child(even) { background-color: #f9fafb; }
        a { color: #2563eb; text-decoration: none; }
        a:hover { text-decoration: underline; }
        .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 10px; color: #9ca3af; }
      </style>
    </head>
    <body>
      <h1>Kanoon Case Finder Report</h1>
      <p><strong>Search Query:</strong> ${query}</p>
      <p><strong>Total Cases:</strong> ${cases.length}</p>
      <p><strong>Generated:</strong> ${new Date().toLocaleString()}</p>
      <table>
        <thead>
          <tr>
            <th>Doc ID</th>
            <th>URL</th>
            <th>Court</th>
            <th>Title</th>
            <th>Decision Date</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
      <div class="footer">
        <p>Generated by Kanoon Case Finder</p>
      </div>
    </body>
    </html>
  `;

  return html;
}

exportPdfBtn.addEventListener('click', () => {
  if (!lastCases.length) return;

  const safeQuery = (lastQuery || 'results').replace(/\s+/g, '_');
  const filename = `cases_${safeQuery}.pdf`;

  const html = casesToPdfHtml(lastCases, lastQuery);

  const opt = {
    margin: 10,
    filename: filename,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2 },
    jsPDF: { orientation: 'landscape', unit: 'mm', format: 'a4' },
  };

  html2pdf().set(opt).from(html).save();
});
