# Recording script & walkthrough

A ~12–13 minute spoken script with shot-by-shot clicks for each demo. Vendor-
neutral, no product names, no stats — practical only. You're on camera for the
intro, transitions and close; you share your screen for each demo with your
camera in a corner.

**Before you hit record:** `./run.sh`, open `http://localhost:7070` in Chrome at
125–150% zoom, bookmarks bar hidden, notifications off, every unrelated tab
closed. For demo 3, have two windows ready side by side — one on `localhost`,
one on `127.0.0.1`.

Legend: **SAY** = spoken; **DO** = what you click.

---

## 0:00 — Intro (camera)

**SAY:** your name and title, then exactly: *"In this Help Net Security video,
I'll discuss how attackers bypass MFA today."*

> "I've spent years on the attacking side as a penetration tester, and more
> recently building multi-turn social-engineering evaluations for AI models. So
> I'll show these the way attackers actually run them, in a lab, and then the
> control that stops each one.
>
> Here's the one idea to hold on to. MFA protects a single moment: the login.
> Every technique in this video attacks something that happens *after* that
> moment — the session the login creates, the person's response to a prompt, a
> proxy that relays a real login, or a permission the user grants an app. So for
> each one: the attack in a lab, then the control that actually closes it."

**DO:** share screen on the landing page. Point at the one-line thesis banner.

---

## 0:45 — 1. Session token theft (~3 min)

**SAY:** "After you pass MFA, the site gives your browser a session cookie. From
then on, that cookie *is* you. Infostealer malware copies it out of the browser.
The attacker loads it on their own machine and is signed in — MFA never fires,
because it already happened."

**DO** (demo1.html, control off):
- Point at the two sides and the device ids. "Victim's real browser on the left; attacker's machine on the right, a different device."
- Click **Sign in with MFA** → the session-cookie chip appears on the victim side; steps 1–2 light up.
- Click **Steal the cookie** → the same cookie lands on the attacker side. "Just the cookie — no password, no code."
- Click **Open the app with it** → step 4 and 5 go red. "Signed in as alice, from another machine. MFA was never asked."

**SAY (control):** "The fix is to stop the cookie being portable — bind the
session to the device that earned it."

**DO:** toggle **bind the session to its device** on; re-run Sign in → Steal →
Open. "Now the replay is refused — `device_mismatch`. The copied cookie is
worthless on another machine."

**SAY:** "So: device-bound session credentials, conditional access that requires
a managed device, short sessions with risk re-checked mid-session, and EDR to
stop the infostealer in the first place."

---

## 3:45 — 2. MFA fatigue / push bombing (~2.5 min)

**SAY:** "The attacker already has the password, from a breach or a phish. They
log in again and again, so the victim's phone fills with approval requests,
often at 2 a.m. Sooner or later someone taps Approve to make it stop — or
because a 'helpdesk' caller told them to."

**DO** (demo2.html, control off):
- Click **Log in 5 times** → the phone fills with prompts; the burst alert fires.
- On the phone, tap **Approve** on one → steps go red. "One careless tap and the attacker is in."

**SAY (control):** "Number matching breaks the blind tap."

**DO:** toggle **number matching** on → Clear → **Log in 5 times**. "Now the
attacker's login screen shows a number." Point at the number chip. On the phone,
try **Approve** without typing it → rejected. "The victim would have to type a
number they were never shown."

**SAY:** "Number matching, burst rate-limiting, a 'this wasn't me' button —
and best of all, phishing-resistant methods where there's no prompt to approve.
One thing from my own research: the social-engineering attacks that work aren't
one clever message, they're a patient conversation that adapts to each refusal,
and AI now runs that at scale, in a cloned voice if needed. So the control can't
be 'spot the bad email' — it has to be process: IT never asks you to approve a
prompt, and every reset is verified out of band."

---

## 6:15 — 3. Adversary-in-the-middle (~3 min) — the key moment

**SAY:** "This is the one that beats most 'MFA-protected' accounts today. The
phishing page isn't a fake copy — it's a reverse proxy in front of the real
login. The victim sees the real page, types the real password, completes the
real MFA, and the proxy passes it all through and keeps the session cookie it
gets back."

**DO:** show the two windows. Read both address bars aloud —
`localhost` (real) vs `127.0.0.1` (relay). "Same-looking page. Different origin.
Hold onto that."

**DO** (demo3-real, real window): click **Register a passkey** (Touch ID) →
**Sign in with passkey**. "On the real origin, the passkey just works."

**DO** (demo3-phish, relay window): point at the victim → relay → real diagram.
- Click **Submit code login (relayed)** → the packet flows through the red relay; a captured-session chip lands. "The code is just a string. The relay forwards it and keeps the session. The victim never sees anything wrong."
- Click **Sign in with passkey** → the browser refuses; the relay node shows the red stop. "The browser won't use the passkey here, because it's bound to the real origin. There's nothing for the relay to capture. *That* is why phishing-resistant MFA is the control that actually stops this."

**SAY:** "Codes, push and SMS all get relayed. Passkeys and FIDO2 keys don't,
because the browser refuses the wrong domain. Add device-bound tokens and
conditional access so even a stolen session fails on the attacker's machine."

---

## 9:15 — 4. OAuth consent abuse (~2.5 min)

**SAY:** "Here the attacker doesn't steal a login at all. They send a link to a
real sign-in page that asks the user to grant a third-party app access — read
your mail, keep access. The user logs in with full MFA and clicks Accept. Now
the attacker's app holds a token with that access, and it keeps working after a
password change, because it was never the password."

**DO** (demo4.html, control off):
- Click **Grant consent** → the refresh-token chip appears on the app side.
- Click **Read alice's mailbox** → mail appears.
- Click **Reset password** → the old password is struck through.
- Click **Read alice's mailbox** again → still reads mail. "The reset didn't touch the token."

**SAY (control):** "Two things close this."

**DO:** click **Revoke the grant** → the token is struck through → **Read**
again → access stops. Then toggle **admin-consent-only** on and click **Grant
consent** → blocked. "A password reset doesn't remove a grant — you have to
revoke it. And high-risk permissions should need an admin, not any user."

---

## 11:30 — Closing demo: the authorization gap (~1 min, optional but recommended)

**SAY:** "One more thing, and it's the pattern behind all four. Imagine every
control I just showed is on — passkey, device-bound session, number matching,
locked-down consent. The login is as protected as it gets. Watch what still
isn't answered."

**DO** (demo5.html, control off):
- Click **Execute** on alice's side, then **Execute with the hijacked session** on the attacker's.
- Point at the log. "Both ran. Both records say the same thing: authenticated session. Nothing here tells alice's $5,000 transfer from the attacker's $9,000 one. Authentication proved *who* logged in — it never proved *this action* was intended."

**DO** (control on):
- Toggle **require action-level authorization evidence** → **Approve this action & execute** on alice's side, then the attacker's button.
- "Now each consequential action carries a fresh approval bound to that action — the amount, the recipient — recorded by the system that ran it. The attacker still holds the session, but the replay can't produce approval for a *new* action. It's rejected."

**SAY:** "That's the direction I think this has to go, especially as more actions
get taken by AI agents on someone's behalf — because an agent is always logged
in. Keep evidence that ties the action to a specific approval, not just a login."

---

## 12:30 — Close (camera, ~45 s)

> "So, four techniques, one pattern. MFA verified *who* logged in, at *one*
> moment. Each attack used what came after — the session, the prompt, the proxy,
> the permission.
>
> Three things to do this quarter. Move your highest-risk users to passkeys or
> security keys — that single change shuts down push fatigue and AiTM kits. Bind
> sessions to devices and re-check risk during the session, so a stolen cookie
> is worthless. And lock down app consent, and review what's already granted.
>
> And one thing from my own research to start planning for now.
> Authentication answers *who logged in*. It doesn't answer *whether this action
> was authorized*. As more actions are taken by AI agents on someone's behalf,
> that gap gets wider — the agent is always 'logged in'. So for anything
> consequential — a payment, a data export, an admin change — keep evidence that
> ties the action itself to a specific approval, recorded by the system that
> executed it, not just a login record. If you can't show that, you can't tell a
> legitimate action from a hijacked session. Thanks for watching."

---

## Setup checklist

- [ ] Camera visible throughout (full for intro/transitions/close, corner during demos).
- [ ] Headset or external mic, quiet room, 10-second test first.
- [ ] 1920×1080, zoom 125–150%, no bookmarks bar, notifications off, no logos or names on screen.
- [ ] Chrome, recording link open, camera + mic allowed.
- [ ] Two windows ready for demo 3 (`localhost` and `127.0.0.1`).
- [ ] 12–13 minutes; stay inside 10–15. No stats.
- [ ] Watch it back once for anything identifying before you submit.
