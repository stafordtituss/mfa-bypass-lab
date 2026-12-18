'use strict';

// MFA bypass teaching lab — localhost only, toy data only.
//
// This server backs four self-contained demos. Each demo SHOWS AN EFFECT
// (a copied cookie works elsewhere; a blind push approval logs someone in;
// a login relayed from the wrong origin succeeds while a passkey refuses;
// an app token outlives a password reset) and gives a toggle for the control
// that closes it. There is no attack tooling here: no kit, no scanning, no
// real services, no real credentials. Everything is a toy, in memory, and is
// wiped when the process stops.
//
// One process listens on one port. Open it two ways:
//   http://localhost:7070    -> the "real" app (Demo 3 relying party)
//   http://127.0.0.1:7070    -> the "relay" origin (Demo 3 look-alike)
// localhost and 127.0.0.1 are DIFFERENT web origins, which is exactly why a
// passkey registered for localhost cannot be used from 127.0.0.1. That browser
// refusal is the key moment of the video, and it is enforced by Chrome, not by
// anything in this file.

const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT ? Number(process.env.PORT) : 7070;
const PUBLIC = path.join(__dirname, 'public');

// ---- toy state (in memory) -------------------------------------------------

const state = {
  // Demo 1: sessions issued by the toy app.
  sessions: new Map(), // token -> { user, deviceId|null }
  // Demo 2: push prompts waiting on the "phone".
  pushes: [],          // { id, num, approved, origin, ts }
  pushLog: [],
  // Demo 3: passkeys registered at the real origin.
  passkeys: new Map(), // credId(base64url) -> { user }
  // Demo 4: consent grants held by the "third-party app".
  grants: new Map(),   // grantId -> { user, scopes, refreshToken, revoked }
  passwordVersion: 1,  // bumped on "reset password" to prove tokens survive it
  // Demo 5: the authorization gap.
  d5Audit: [],             // executed/rejected actions
  d5Approvals: new Map(),  // nonce -> { amount, to }  (approval bound to one action)
  d5Used: new Set(),       // approval nonces already spent (one-time)
};

const REAL_USER = 'alice';
const REAL_PASS = 'correct-horse';   // toy, printed in the UI
const REAL_CODE = '246810';          // toy stand-in for an authenticator code

function b64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function newToken() { return b64url(crypto.randomBytes(18)); }

// ---- tiny http helpers -----------------------------------------------------

function send(res, code, body, headers) {
  const h = Object.assign({ 'Content-Type': 'application/json' }, headers || {});
  res.writeHead(code, h);
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch { resolve({}); } });
  });
}

const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };
function serveStatic(res, urlPath) {
  let rel = urlPath === '/' ? '/index.html' : urlPath;
  rel = rel.split('?')[0];
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC)) return send(res, 403, { error: 'no' });
  fs.readFile(file, (err, buf) => {
    if (err) return send(res, 404, { error: 'not found' });
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(buf);
  });
}

// ---- request handler -------------------------------------------------------

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, `http://${req.headers.host}`);
  const p = u.pathname;
  const origin = `http://${req.headers.host}`;

  if (!p.startsWith('/api/')) return serveStatic(res, p);
  const body = req.method === 'POST' ? await readBody(req) : {};

  try {
    // ===== Demo 1: session token theft / replay ============================
    if (p === '/api/d1/login' && req.method === 'POST') {
      // Login with MFA succeeds; issue a session token. If device binding is
      // on, pin the token to the device id the browser presents.
      if (body.user !== REAL_USER || body.pass !== REAL_PASS || body.code !== REAL_CODE) {
        return send(res, 401, { error: 'bad credentials or code' });
      }
      const token = newToken();
      state.sessions.set(token, { user: REAL_USER, deviceId: body.bindDevice ? body.deviceId : null });
      return send(res, 200, { token, bound: !!body.bindDevice });
    }
    if (p === '/api/d1/resource' && req.method === 'POST') {
      // Access a protected resource using only a session token — this is what
      // a replayed (stolen) cookie does. With binding on, the token is only
      // honoured from the device it was issued to.
      const s = state.sessions.get(body.token);
      if (!s) return send(res, 401, { error: 'no session' });
      if (s.deviceId && s.deviceId !== body.deviceId) {
        return send(res, 401, { error: 'device_mismatch', bound: true });
      }
      return send(res, 200, { user: s.user, secret: 'quarterly numbers.pdf', bound: !!s.deviceId });
    }

    // ===== Demo 2: MFA fatigue / push bombing ==============================
    if (p === '/api/d2/push' && req.method === 'POST') {
      // Each login attempt raises a push prompt on the phone. With number
      // matching on, the prompt carries a 2-digit number the user must type.
      const num = Math.floor(Math.random() * 90 + 10);
      const push = { id: newToken().slice(0, 8), num, approved: null, ts: Date.now() };
      state.pushes.push(push);
      // burst detector: count prompts in the last 60s
      const recent = state.pushes.filter((x) => Date.now() - x.ts < 60000).length;
      return send(res, 200, { id: push.id, num, burst: recent });
    }
    if (p === '/api/d2/prompts' && req.method === 'GET') {
      return send(res, 200, { pushes: state.pushes.slice(-12) });
    }
    if (p === '/api/d2/respond' && req.method === 'POST') {
      const push = state.pushes.find((x) => x.id === body.id);
      if (!push) return send(res, 404, { error: 'gone' });
      if (body.action === 'deny') { push.approved = false; return send(res, 200, { ok: true }); }
      // Approve. If number matching is on, the typed number must match.
      if (body.numberMatching) {
        if (String(body.typed) !== String(push.num)) {
          return send(res, 200, { ok: false, reason: 'number_mismatch', expected: 'hidden' });
        }
      }
      push.approved = true;
      return send(res, 200, { ok: true, signedIn: true });
    }
    if (p === '/api/d2/reset' && req.method === 'POST') { state.pushes = []; return send(res, 200, { ok: true }); }

    // ===== Demo 3: AiTM relay vs passkey origin binding ====================
    if (p === '/api/d3/login' && req.method === 'POST') {
      // The "real" login endpoint. The relay page on the other origin calls
      // this server-side with whatever the victim typed, and captures the
      // session it gets back — that is the TOTP/password relay, at effect level.
      if (body.user !== REAL_USER || body.pass !== REAL_PASS || body.code !== REAL_CODE) {
        return send(res, 401, { error: 'bad credentials or code' });
      }
      const token = newToken();
      state.sessions.set(token, { user: REAL_USER, deviceId: null });
      return send(res, 200, { token, where: origin });
    }
    if (p === '/api/d3/passkey/register' && req.method === 'POST') {
      // Store a passkey for the real origin. We keep this demo-simple: the
      // pedagogical point is origin binding, which the browser enforces before
      // any assertion reaches us.
      if (!origin.includes('localhost')) {
        return send(res, 400, { error: 'register passkeys from the real app (localhost)' });
      }
      state.passkeys.set(body.credId, { user: REAL_USER });
      return send(res, 200, { ok: true });
    }
    if (p === '/api/d3/passkey/verify' && req.method === 'POST') {
      // A passkey assertion arrives with clientDataJSON naming the origin the
      // browser actually ran it on. Even if something reached here, we refuse
      // an origin that is not the real app.
      let clientOrigin = '';
      try { clientOrigin = JSON.parse(Buffer.from(body.clientDataJSON, 'base64').toString()).origin; } catch {}
      if (!clientOrigin.includes('localhost')) {
        return send(res, 401, { error: 'origin_mismatch', clientOrigin });
      }
      if (!state.passkeys.has(body.credId)) return send(res, 401, { error: 'unknown credential' });
      const token = newToken();
      state.sessions.set(token, { user: REAL_USER, deviceId: null });
      return send(res, 200, { token, clientOrigin });
    }

    // ===== Demo 4: OAuth consent abuse =====================================
    if (p === '/api/d4/consent' && req.method === 'POST') {
      // The user grants a third-party app mail.read + offline_access. With
      // admin-consent-only on, user consent is blocked and routed to an admin.
      if (body.adminConsentOnly && !body.asAdmin) {
        return send(res, 403, { error: 'admin_approval_required' });
      }
      const grantId = newToken().slice(0, 10);
      const grant = { user: REAL_USER, scopes: ['mail.read', 'offline_access'], refreshToken: newToken(), revoked: false };
      state.grants.set(grantId, grant);
      return send(res, 200, { grantId, refreshToken: grant.refreshToken, scopes: grant.scopes });
    }
    if (p === '/api/d4/read-mail' && req.method === 'POST') {
      // The app uses its refresh token to read mail. This keeps working after
      // a password reset (the token was never the password) until the grant
      // is revoked.
      const grant = [...state.grants.values()].find((g) => g.refreshToken === body.refreshToken);
      if (!grant) return send(res, 401, { error: 'no such token' });
      if (grant.revoked) return send(res, 401, { error: 'grant_revoked' });
      return send(res, 200, {
        mailbox: [
          { from: 'billing@demo-lab.test', subject: 'Invoice #4021' },
          { from: 'hr@demo-lab.test', subject: 'Offsite logistics' },
        ],
        afterPasswordReset: state.passwordVersion > 1,
      });
    }
    if (p === '/api/d4/reset-password' && req.method === 'POST') {
      state.passwordVersion += 1;
      return send(res, 200, { ok: true, passwordVersion: state.passwordVersion });
    }
    if (p === '/api/d4/revoke' && req.method === 'POST') {
      const grant = state.grants.get(body.grantId);
      if (grant) grant.revoked = true;
      return send(res, 200, { ok: true });
    }

    // ===== Demo 5: the authorization gap ===================================
    if (p === '/api/d5/approve' && req.method === 'POST') {
      // The user approves ONE specific action. The approval is bound to that
      // action's details (amount + recipient) and recorded by the executor.
      // The client gets back only an opaque nonce to present at execution.
      const nonce = newToken().slice(0, 10);
      state.d5Approvals.set(nonce, { amount: body.amount, to: body.to });
      return send(res, 200, { nonce, amount: body.amount, to: body.to });
    }
    if (p === '/api/d5/execute' && req.method === 'POST') {
      // Execute an action "on the session". With requireEvidence off, a valid
      // session is enough — which is why a hijacked session is indistinguishable
      // from the real user. With it on, the action needs an approval bound to
      // THIS action; a replayed session cannot produce one for a new action.
      const { actor, amount, to, requireEvidence, nonce } = body;
      let result, approved = false, reason = '';
      if (!requireEvidence) {
        result = 'EXECUTED';
      } else {
        const appr = nonce && state.d5Approvals.get(nonce);
        if (!appr) { result = 'REJECTED'; reason = 'no approval for this action'; }
        else if (appr.amount !== amount || appr.to !== to) { result = 'REJECTED'; reason = 'approval is bound to a different action'; }
        else if (state.d5Used.has(nonce)) { result = 'REJECTED'; reason = 'approval already spent'; }
        else { result = 'EXECUTED'; approved = true; state.d5Used.add(nonce); }
      }
      const entry = { actor, amount, to, result, approved, reason, ts: Date.now() };
      state.d5Audit.push(entry);
      return send(res, 200, entry);
    }
    if (p === '/api/d5/audit' && req.method === 'GET') {
      return send(res, 200, { audit: state.d5Audit.slice(-10) });
    }
    if (p === '/api/d5/reset' && req.method === 'POST') {
      state.d5Audit = []; state.d5Approvals.clear(); state.d5Used.clear();
      return send(res, 200, { ok: true });
    }

    return send(res, 404, { error: 'unknown endpoint' });
  } catch (e) {
    return send(res, 500, { error: String(e && e.message || e) });
  }
});

server.listen(PORT, () => {
  console.log(`MFA bypass lab on:`);
  console.log(`  real app:   http://localhost:${PORT}`);
  console.log(`  relay side: http://127.0.0.1:${PORT}   (Demo 3 only)`);
});
