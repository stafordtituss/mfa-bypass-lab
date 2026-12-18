# How attackers bypass MFA today — a demo lab

MFA protects a single moment: the login. It proves *who* signed in. It does not
prove that what happens next — the session, the prompt, the proxy, the
permission — was actually authorized by that person. Every technique in this lab
attacks that gap, *after* the login succeeds.

This is a small, local, interactive lab that shows the **effect** of four
techniques and, for each, a **toggle** for the control that closes it. There is
no attack tooling here: no kit, no scanning, no real services, no credentials.
Everything is a toy, held in memory, and gone when you stop the process.

## Run it

Needs [Node.js](https://nodejs.org) (any recent version). No install step, no
dependencies.

```
./run.sh
```

Then open **http://localhost:7070** in Chrome. The landing page links to all four
demos. Change the port with `PORT=8080 ./run.sh`. Stop it with `Ctrl-C`.

Each demo has a **step strip** across the top that lights up as you click, a
clearly labelled **victim side** and **attacker side**, and the moving artifact
(a session cookie, a number, a refresh token) shown as it moves. Flip the
control toggle and run it again to see the attack fail.

Toy login everywhere: user `alice`, password `correct-horse`, code `246810`.

## The four demos

| # | What it shows | Control toggle |
|---|---|---|
| 1 | A session cookie copied to another machine signs you in with no prompt | Bind the session to its device → the replay is refused (`device_mismatch`) |
| 2 | A flood of push prompts until one is tapped Approve | Number matching → a blind tap can't work, plus a burst alert |
| 3 | A login relayed from a look-alike **origin** captures a code-based session | A passkey → the browser refuses it on the wrong origin |
| 4 | An app keeps reading mail after a password reset | Admin-consent-only, then revoke the grant |
| 5 (closing) | With every control on, a hijacked session's action is indistinguishable from the real one | Action-level authorization evidence bound to each action |

### Demo 3 needs two origins (this is the key moment)

Demo 3 is served on two origins from the same process:

- the **real app** at `http://localhost:7070/demo3-real.html`
- the **relay origin** at `http://127.0.0.1:7070/demo3-phish.html`

`localhost` and `127.0.0.1` are different web origins, which is the whole point.
Register a passkey on the real app first (it uses the platform authenticator —
Touch ID on a Mac; Chrome DevTools' virtual authenticator also works). Then on
the relay origin, the **code** login is relayed and the session captured, but the
**passkey** is refused by the browser before anything is sent, because it is
bound to `localhost`. That refusal is enforced by Chrome, not by this code.

## Recording order (one line per segment)

1. **Token theft** — `demo1.html`: Sign in → Steal the cookie → Open the app with it (signed in). Toggle *bind* on, re-run → `device_mismatch`.
2. **Push bombing** — `demo2.html`: Log in 5 times → tap Approve on the phone (signed in). Toggle *number matching* on, flood again, blind Approve → rejected.
3. **AiTM** — register a passkey on `demo3-real.html`; on `127.0.0.1:…/demo3-phish.html` do the relayed code login (captured), then the passkey → browser refuses. **Key moment.**
4. **Consent abuse** — `demo4.html`: Grant consent → Read mail → Reset password → Read again (still works). Toggle *admin-consent-only* → blocked; or Revoke → access stops.

A full spoken script and a shot-by-shot walkthrough are in
[`recording-script.md`](recording-script.md).

## Notes

- Nothing on screen names a company, product or project. Keep it that way.
- The lab holds no real data. Still, close unrelated tabs and turn off
  notifications before recording.
- Browser zoom 125–150% so text reads on a phone.
