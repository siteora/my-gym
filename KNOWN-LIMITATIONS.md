# MY GYM - known limitations (recorded, not fixed)

1. Email delivery for password resets. The Supabase project has no custom SMTP
   (smtp_host, smtp_user, smtp_sender all empty). Reset mail goes out through
   Supabase's built-in mailer: sender noreply@mail.app.supabase.io, English default
   template, hard cap 2 emails per hour, and delivery only to project team member
   addresses. Consequence: reset mail works for anas.ibrahiim77@gmail.com (project
   owner) and would silently never arrive for any other member. Not to be fixed by
   buying or configuring a mail provider without the user's explicit approval.

2. Exercise read API. A signed-in technical visitor can page through the exercise
   records through the app's own read API. This is not a published dataset and the
   app does not rehost the RepDB dataset or its images in bulk; no refactor wanted.

3. Password change inside the app. Built: Settings now has a change-password card
   (current password, new password, authenticator code). It verifies the current
   password and the code on a throwaway client, updates the password from that
   aal2 session, then signs out so other sessions have to sign in again. The emailed
   reset link still works as the recovery route when the password is lost.
