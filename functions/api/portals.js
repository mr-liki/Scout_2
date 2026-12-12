const STORAGE_KEY = 'government-job-portals-v1';
const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
const respond = (body, status = 200) => new Response(JSON.stringify(body), { status, headers });
function normalize(portals) {
  if (!Array.isArray(portals) || portals.length > 50) throw new Error('Provide no more than 50 portals.');
  const seen = new Set();
  return portals.map(portal => {
    if (!portal || typeof portal.name !== 'string' || typeof portal.url !== 'string') throw new Error('Invalid portal.');
    const name = portal.name.trim();
    let url; try { url = new URL(portal.url.trim()); } catch { throw new Error('Invalid portal URL.'); }
    if (!name || name.length > 80 || portal.url.length > 2048 || url.protocol !== 'https:' || !url.hostname || url.username || url.password || /(^localhost$|\.localhost$|\.local$|\.internal$|\.test$|\.example$|^\d+\.\d+\.\d+\.\d+$|:)/i.test(url.hostname)) throw new Error('Use a public HTTPS portal URL.');
    if (seen.has(url.href)) throw new Error('Duplicate portal URL.');
    seen.add(url.href);
    return { name, url: url.href };
  });
}
export async function onRequestGet({ env }) {
  if (!env.PORTALS) return respond({ error: 'Cloud storage is not configured yet.' }, 503);
  try {
    const portals = await env.PORTALS.get(STORAGE_KEY, 'json');
    return respond({ portals: Array.isArray(portals) ? portals : [] });
  } catch { return respond({ error: 'Could not read the saved portal list.' }, 500); }
}
export async function onRequestPut({ request, env }) {
  if (!env.PORTALS || !env.ADMIN_KEY) return respond({ error: 'Cloud storage or admin key is not configured yet.' }, 503);
  if (request.headers.get('x-admin-key') !== env.ADMIN_KEY) return respond({ error: 'Incorrect admin key.' }, 401);
  let portals;
  try {
    const raw = await request.text();
    if (raw.length > 120000) return respond({ error: 'Portal list is too large.' }, 413);
    portals = normalize(JSON.parse(raw).portals);
  } catch (error) { return respond({ error: error.message || 'Invalid portal list.' }, 400); }
  try {
    await env.PORTALS.put(STORAGE_KEY, JSON.stringify(portals));
    return respond({ portals });
  } catch { return respond({ error: 'Could not save the portal list. Try again shortly.' }, 500); }
}
