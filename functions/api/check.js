const jobTerms = /\b(vacanc(?:y|ies)|recruitment|current openings?|job openings?|apply online|notification|advertisement|positions? available)\b/i;
const closedTerms = /\b(no current (?:openings?|vacanc(?:y|ies))|no jobs? available|no vacancies|recruitment closed|applications? closed)\b/i;
const ignored = /\b(login|register|home|about|contact|privacy|terms|archive|previous|results?|admit card|exam calendar)\b/i;
const nonOpening = /\b(selected candidates?|selection list|roll numbers?|final result|shortlisted|interview|call letters?|admit cards?|corrigendum)\b/i;
const csAi = /\b(computer science|computer engineering|information technology|IT|software|programmer|developer|cyber\s?security|information security|data scien(?:ce|tist)|data engineer|machine learning|artificial intelligence|AI|ML|cloud engineer|systems? analyst|network engineer|database|digital technology|fintech)\b/i;
const privateHost = /(^localhost$|\.localhost$|\.local$|\.internal$|\.test$|\.example$|^\d+\.\d+\.\d+\.\d+$|:|^0x)/i;
const rbiSearch = 'https://www.rbi.org.in/scripts/SearchResults.aspx?search=rbi+vacancies';
function validUrl(value) { try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password && !privateHost.test(url.hostname) && url.hostname.includes('.') ? url : null; } catch { return null; } }
function json(value, status = 200) { return new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } }); }
function textOnly(value) { return value.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/gi, ' ').replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/\s+/g, ' ').trim(); }
async function checkPortal(portal) {
  const url = validUrl(portal.url);
  if (!url) return { ...portal, status: 'unknown', message: 'Invalid or unsupported URL.', jobs: [] };
  try {
    const source = url.hostname === 'opportunities.rbi.org.in' ? new URL(rbiSearch) : url;
    const response = await fetch(source.href, { headers: { 'accept': 'text/html', 'user-agent': 'GovernmentJobTracker/1.0' }, redirect: 'error', signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error(`Portal returned HTTP ${response.status}`);
    const type = response.headers.get('content-type') || '';
    if (!type.includes('text/html')) throw new Error('This portal does not return an HTML page');
    const html = (await response.text()).slice(0, 1500000);
    const plain = textOnly(html);
    if (source === url && closedTerms.test(plain)) return { ...portal, sourceUrl: source.href, status: 'none', message: 'The portal says no current openings are available.', jobs: [] };
    const jobs = []; const pattern = /<a\b[^>]*href\s*=\s*(["'])(.*?)\1[^>]*>([\s\S]*?)<\/a>/gi;
    for (const match of html.matchAll(pattern)) {
      const title = textOnly(match[3]).slice(0, 140);
      if (!title || !jobTerms.test(title) || !csAi.test(title) || ignored.test(title) || nonOpening.test(title)) continue;
      let link; try { link = new URL(match[2], source); } catch { continue; }
      if (link.protocol !== 'https:' || (link.hostname !== source.hostname && !(source.href === rbiSearch && link.hostname === 'rbi.org.in'))) continue;
      if (!jobs.some(job => job.url === link.href)) jobs.push({ title, url: link.href });
      if (jobs.length >= 12) break;
    }
    if (jobs.length) return { ...portal, sourceUrl: source.href, status: 'open', message: source.href === rbiSearch ? "RBI's career host did not respond, so these leads come from RBI's official search page. Confirm which applications are open." : 'Potential recruitment links found. Check the posting dates and application status.', jobs };
    return { ...portal, sourceUrl: source.href, status: 'none', message: 'No CS or AI postings found on this page. Check the official portal for roles hidden behind search or JavaScript.', jobs: [] };
  } catch (error) { return { ...portal, status: 'unknown', message: `Could not read portal: ${error.message}`, jobs: [] }; }
}
export async function onRequestPost({ request }) {
  let body; try { body = await request.json(); } catch { return json({ error: 'Invalid JSON.' }, 400); }
  if (!Array.isArray(body.portals) || body.portals.length < 1 || body.portals.length > 50 || body.portals.some(p => !p || typeof p.name !== 'string' || typeof p.url !== 'string' || p.name.length > 80 || p.url.length > 2048)) return json({ error: 'Provide 1 to 50 valid portals.' }, 400);
  const portals = body.portals.map(p => ({ name: p.name.trim(), url: p.url.trim() }));
  const results = new Array(portals.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(5, portals.length) }, async () => {
    while (next < portals.length) {
      const index = next++;
      results[index] = await checkPortal(portals[index]);
    }
  }));
  return json({ results });
}
