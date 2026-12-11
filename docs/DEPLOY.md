# Deployment

## Google sign-in

1. In Google Cloud, configure the OAuth consent screen and create a Web application OAuth client. Add your development and production web origins. Register the redirect URI shown on the Supabase Google provider page, normally `https://<project-ref>.supabase.co/auth/v1/callback`. For a local Supabase Auth instance, use `http://127.0.0.1:54321/auth/v1/callback`. [Supabase Google provider guide](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
2. In Supabase Authentication, enable Google and save the Google client ID and secret. Add a test account to the Google consent screen while the OAuth app is in testing.
3. Under Authentication → URL Configuration, set the Site URL to `https://openmocktest.com`. Allow the app callbacks `http://localhost:3000/auth/callback/**` and `https://openmocktest.com/auth/callback/**`. The wildcard after the callback slash covers the return path and PKCE flow ID in the query string. Use one development hostname consistently so the browser sends its verifier cookie on return. [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
4. Set `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for the Next.js build. The public key belongs to the same Supabase project as the URL. Set `SUPABASE_SERVICE_ROLE_KEY` as a server-side secret.
5. Visit a dashboard URL as a guest, sign in with a test Google account, and confirm the browser returns to that path and query. Reload to verify the session persists. Check that a cancelled sign-in offers a retry and the guest link returns home.
