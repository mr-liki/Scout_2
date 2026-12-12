const key = 'government-job-portals-v1';
const portalsEl = document.querySelector('#portals');
const resultsEl = document.querySelector('#results');
const statusEl = document.querySelector('#status');
const start = document.querySelector('#start');
const exportButton = document.querySelector('#export');
const importInput = document.querySelector('#import');
let portals = [];
try { const saved = JSON.parse(localStorage.getItem(key) || '[]'); if (Array.isArray(saved)) portals = saved.filter(p => p && typeof p.name === 'string' && typeof p.url === 'string').slice(0, 50); } catch {}
function save() { localStorage.setItem(key, JSON.stringify(portals)); render(); }
function render() {
  portalsEl.replaceChildren();
  for (const [i, p] of portals.entries()) {
    const row = document.createElement('div'); row.className = 'portal';
    const info = document.createElement('div'); const name = document.createElement('strong'); name.textContent = p.name;
    const link = document.createElement('a'); link.href = p.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = p.url;
    const remove = document.createElement('button'); remove.className = 'remove'; remove.textContent = 'Remove'; remove.setAttribute('aria-label', `Remove ${p.name}`); remove.onclick = () => { portals.splice(i, 1); save(); };
    info.append(name, link); row.append(info, remove); portalsEl.append(row);
  }
  start.disabled = !portals.length;
  exportButton.disabled = !portals.length;
  document.querySelector('#portal-count').textContent = `(${portals.length}/50)`;
  statusEl.textContent = portals.length ? 'Ready to check.' : 'Add a portal to begin.';
}
exportButton.addEventListener('click', () => {
  const file = new Blob([JSON.stringify(portals, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url; link.download = 'government-job-portals.json';
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
importInput.addEventListener('change', async () => {
  const file = importInput.files?.[0];
  if (!file) return;
  try {
    if (file.size > 100000) throw new Error('The file is too large.');
    const parsed = JSON.parse(await file.text());
    if (!Array.isArray(parsed)) throw new Error('Choose a portal list exported from this tracker.');
    const incoming = parsed.map(p => {
      if (!p || typeof p.name !== 'string' || typeof p.url !== 'string') throw new Error('The file contains an invalid portal.');
      const name = p.name.trim(); const url = new URL(p.url);
      if (!name || name.length > 80 || url.protocol !== 'https:' || !url.hostname || p.url.length > 2048) throw new Error('The file contains an invalid portal.');
      return { name, url: url.href };
    });
    const merged = [...portals];
    for (const p of incoming) if (!merged.some(existing => existing.url === p.url)) merged.push(p);
    if (merged.length > 50) throw new Error('The combined list exceeds 50 portals. Remove some portals first.');
    const added = merged.length - portals.length;
    portals = merged; save(); statusEl.textContent = `Imported ${added} portal${added === 1 ? '' : 's'}. Your list is saved in this browser.`;
  } catch (error) { statusEl.textContent = `Import failed: ${error.message}`; }
  finally { importInput.value = ''; }
});
document.querySelector('#add').addEventListener('submit', e => {
  e.preventDefault(); const name = document.querySelector('#name').value.trim(); let url;
  try { url = new URL(document.querySelector('#url').value.trim()); } catch { return; }
  if (url.protocol !== 'https:' || !url.hostname || portals.length >= 50) { alert('Enter an HTTPS URL. The limit is 50 portals.'); return; }
  if (portals.some(p => p.url === url.href)) { alert('This portal is already listed.'); return; }
  portals.push({ name, url: url.href }); e.target.reset(); save();
});
start.addEventListener('click', async () => {
  start.disabled = true; start.textContent = 'Checking…'; statusEl.textContent = `Checking ${portals.length} portal(s)…`; resultsEl.replaceChildren();
  try {
    const response = await fetch('/api/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ portals }) });
    const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Request failed');
    for (const item of data.results) {
      const row = document.createElement('article'); row.className = 'result'; const body = document.createElement('div');
      const title = document.createElement('strong'); title.textContent = item.name;
      const link = document.createElement('a'); link.href = item.sourceUrl || item.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = item.sourceUrl && item.sourceUrl !== item.url ? 'Open official source checked' : 'Open career portal';
      const message = document.createElement('p'); message.className = 'message'; message.textContent = item.message;
      body.append(title, link, message);
      if (item.jobs?.length) { const list = document.createElement('ul'); for (const job of item.jobs) { const li = document.createElement('li'); const a = document.createElement('a'); a.href = job.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = job.title; li.append(a); list.append(li); } body.append(list); }
      const badge = document.createElement('span'); badge.className = `badge ${item.status}`; badge.textContent = item.status === 'open' ? 'Possible CS/AI openings' : item.status === 'none' ? 'No CS/AI matches' : 'Needs review'; row.append(body, badge); resultsEl.append(row);
    }
    statusEl.textContent = `Checked ${data.results.length} portal(s) at ${new Date().toLocaleString()}. Confirm deadlines on the official site.`;
  } catch (error) { statusEl.textContent = `Check failed: ${error.message}`; }
  finally { start.disabled = !portals.length; start.textContent = 'Start checking'; }
});
render();
