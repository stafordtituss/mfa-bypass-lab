# How attackers bypass MFA today — demo lab

A small, local teaching lab for a short video on four ways attackers get past
MFA, and the control that stops each one. Every demo shows the **effect** of a
technique and gives a **toggle** for the control. There is no attack tooling
here: no kit, no scanning, no real services, no real credentials. Everything is
a toy, held in memory, and gone when you stop the process.

The one idea behind all four: MFA protects a single moment, the login. Each
technique attacks something that happens *after* it — the session, the prompt,
the proxy, or the permission.

## Run it

Needs [Node.js](https://nodejs.org) (any recent version). No install step, no
dependencies.

```
./run.sh
```

Then open **http://localhost:7070** in Chrome. The landing page links to all
four demos. (Change the port with `PORT=8080 ./run.sh` if 7070 is taken.)

To stop it: `Ctrl-C` in the terminal.

## The four demos

| # | Attack it shows | Control toggle |
|---|---|---|
| 1 | A session token replayed in a second "browser" signs you in with no prompt | Bind the session to its device; the replay is refused (`device_mismatch`) |
| 2 | A flood of push prompts until one is tapped Approve | Number matching — a blind tap can't work, plus a burst alert |
| 3 | A login relayed from a look-alike **origin** captures a code-based session | A passkey: the browser refuses it on the wrong origin |
| 4 | An app keeps reading mail after a password reset | Admin-consent-only, then revoke the grant |

Toy login everywhere: user `alice`, password `correct-horse`, code `246810`.

### Demo 3 is the key moment — it needs two origins

Demo 3 is served on two origins from the same process:

- the **real app** at `http://localhost:7070/demo3-real.html`
- the **relay origin** at `http://127.0.0.1:7070/demo3-phish.html`

`localhost` and `127.0.0.1` are different web origins, which is the whole point.
On the real app, register a passkey first (uses the platform authenticator —
Touch ID on a Mac; Chrome DevTools' virtual authenticator also works). Then on
the relay origin: the **code** login is relayed and the session is captured, but
the **passkey** is refused by the browser before anything is sent, because it is
bound to `localhost`. That refusal is enforced by Chrome, not by this code.

## Recording order (one line per segment)

1. **Token theft** — `demo1.html`: Sign in, Replay (signed in). Toggle *bind* on, Sign in again, Replay → `device_mismatch`.
2. **Push bombing** — `demo2.html`: Send 5 prompts, Approve one on the phone (signed in). Toggle *number matching* on, flood again, try a blind Approve → rejected.
3. **AiTM** — on `demo3-real.html` register a passkey; on `127.0.0.1:…/demo3-phish.html` do the relayed code login (session captured), then Sign in with passkey → browser refuses. **This is the key moment.**
4. **Consent abuse** — `demo4.html`: Accept consent, App reads mail, Reset password, read again (still works). Toggle *admin-consent-only* on, consent is blocked; or Revoke → access stops.

Optional closing panel on the landing page states the thesis in generic terms.

## Notes for recording

- Nothing on screen names a company, product or project. Keep it that way.
- The lab holds no real data. Still, close unrelated tabs and turn off
  notifications before you record.
- Browser zoom 125–150% so text reads on a phone.
