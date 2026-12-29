# Skillstair emails

Skillstair sends learners two kinds of email. Supabase sends them; you paste the wording in by hand (the app cannot do this for you).

| Email | When | Template in Supabase | Uses |
|---|---|---|---|
| **Confirm sign up** | right after someone signs up with an email and a password | **Confirm sign up** | `confirm-signup.html` in this folder: shows the **6-digit code** (`{{ .Token }}`) |
| **Reset password** | when someone taps "Forgot your password?" | **Reset Password** | Supabase's own default template: a **link** (`{{ .ConfirmationURL }}`). Leave it as it is, or add your own words around the link. |

`magic-link.html` is **not used any more** (Skillstair no longer signs people in with a code, only a password or Google). It is still in this folder; tell me if you want it deleted.
The "Magic Link", "Change Email Address" and "Invite user" templates are never sent by Skillstair.

## What to do in Supabase (about 10 minutes)

1. **Authentication > Emails** (in older dashboards: Authentication > Email Templates).
2. **Confirm sign up**
   - Subject: `Your Skillstair code: {{ .Token }}`
   - Message body: paste the whole of `confirm-signup.html`.
3. **Reset Password**: leave the default. It must contain `{{ .ConfirmationURL }}` (the link). The link opens `https://skillstair.app/signup`, which shows "Choose a new password".
4. Save.

The code is written by `{{ .Token }}`. Do not remove it. If the Confirm sign up template has `{{ .ConfirmationURL }}` instead of `{{ .Token }}`, Supabase sends a link and not a code, and the six boxes in the app would have nothing to check.

## Settings that must match the app

Open **Authentication > Providers > Email** (older dashboards: Authentication > Sign In / Providers) and check:

| Setting | Value | Why |
|---|---|---|
| Enable Email provider | On | |
| **Confirm email** | **On** | A new account must prove its email with the code. The app also notices "Email not confirmed" at sign in and sends a new code. |
| **Email OTP Length** | **6** | The app shows 6 boxes. Some new projects start with 8. |
| **Email OTP Expiration** | **3600** (seconds) | The app says "It works for 1 hour" and treats a wrong code after 1 hour as expired. |
| **Minimum password length** | **8** | The app asks for at least 8 characters. |
| Minimum interval between emails | 60 seconds (the default) | Matches the "Resend code in 60s" button. |
| Allow unverified email sign-ins | **Off** | Keeps account linking with Google safe (see DEPLOY.md). |

## One important thing: email sending limits

Supabase's built-in email sender is only for trying things out: it sends very few emails an hour (at the time of writing, about 2 an hour for the whole project), and only to people in your team. Before real learners use the app, set up **Authentication > Emails > SMTP Settings** with a real email service (for example Resend or Brevo; both have free plans). Until you do, learners will not receive their codes or reset links.

## What a learner sees

1. **Sign up:** full name, email and password (or **Continue with Google**).
2. An email arrives with a 6-digit code. They type or paste it (on a phone the keyboard offers to fill it). They are in, and pick a track.
3. **Sign in:** email and password (or Google). Forgot the password? One tap sends the reset email.
