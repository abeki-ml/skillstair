# Skillstair emails for the 6-digit code

Skillstair now signs people in with a 6-digit code sent by email. Supabase sends the email; these two files are what it says.
Paste them in by hand (the app cannot do this for you).

## What to do in Supabase (about 10 minutes)

1. **Open Authentication > Emails** (in older dashboards: Authentication > Email Templates).
2. **Confirm sign up** (this is the email a NEW learner gets)
   - Subject: `Your Skillstair code: {{ .Token }}`
   - Message body: paste the whole of `confirm-signup.html`.
3. **Magic Link** (this is the email a RETURNING learner gets)
   - Subject: `Your Skillstair sign-in code: {{ .Token }}`
   - Message body: paste the whole of `magic-link.html`.
4. Save each template.

The code is written by `{{ .Token }}`. Do not remove it. If a template has `{{ .ConfirmationURL }}` instead of `{{ .Token }}`, Supabase sends a link and not a code.

## Settings that must match the app

Open **Authentication > Providers > Email** and check:

| Setting | Value | Why |
|---|---|---|
| Enable Email provider | On | |
| **Email OTP Length** | **6** | The app shows 6 boxes. Some new projects start with 8. |
| **Email OTP Expiration** | **600** (seconds) | The app says "It works for 10 minutes" and treats a wrong code after 10 minutes as expired. |
| Minimum interval between emails | 60 seconds (the default) | Matches the "Resend code in 60s" button. |
| Confirm email | Either. Both templates above work with it on or off. | |

## One important thing: email sending limits

Supabase's built-in email sender is only for trying things out: it sends very few emails an hour (at the time of writing, about 2 an hour for the whole project), and only to people in your team. Before real learners use the app, set up **Authentication > Emails > SMTP Settings** with a real email service (for example Resend or Brevo; both have free plans). Until you do, learners will not receive their codes. This also affects the password-reset email.

## What a learner sees

1. Types their email (and name when signing up), taps **Send me a code**.
2. Gets an email like these two templates, with the code in big letters.
3. Types or pastes the 6 digits. On a phone, the keyboard offers to fill the code.
4. They are in. A new learner then picks a track.

## The password-reset email

Not changed. It still sends a link (the "Reset password" template). Learners who made their account with a password can keep using it: on the Sign in tab, tap **Use it**.
