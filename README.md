# Anumathi

An installable, local TOTP authenticator. Generates six- or eight-digit codes with SHA-1, SHA-256 or SHA-512. Supports individual otpauth TOTP QR codes, QR images and manual Base32 keys. No cloud sync, HOTP, bulk migration, push approvals or passkeys.

## Run locally

Use Node.js 22+ and Python 3.

```sh
npm ci
npm test
npm run build
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open http://127.0.0.1:8080 in a current browser. For a phone, serve dist at the root of a dedicated trusted HTTPS origin. Vercel settings are included. Keep the hostname stable. On iPhone open in Safari, select Share → Add to Home Screen, then launch from the icon before creating the vault. Allow the first online load to finish before going offline.

## Try it safely

1. Create a vault with a long unique passphrase. There is no reset.
2. Test first with a fictional account and public example key JBSWY3DPEHPK3PXP. Never use this example for a real account.
3. For enrollment, choose the service's authenticator app option, scan the setup QR, check the account and settings, then save. Enter the code on the service to verify. Keep automatic time enabled.
4. Keep service recovery codes separately. Save a new encrypted backup after every change. Test restore on a fresh browser profile using the backup passphrase. Restore is available before vault creation only. Removing an entry does not disable two-factor authentication at the service.

## Security boundaries

Experimental software without an independent security audit. Keep an alternate sign-in method. Site storage may be erased by browser cleanup, private browsing or device loss. The vault and exported JSON use Web Crypto AES-256-GCM with a random 12-byte IV per save and PBKDF2-SHA256 (600,000 iterations, random 16-byte salt). A copied vault permits offline passphrase guesses.

The browser holds secrets in memory while unlocked. The app locks when hidden or after two minutes of inactivity. Copying exposes the current code to the clipboard. QR screenshots contain reusable secrets. The host, updates, browser, extensions and device must be trusted. Malicious scripts served on this origin could read unlocked data. Avoid third-party analytics and unreviewed deployments. The app bundles jsQR locally and has no account API.

Tests cover all 18 RFC 6238 Appendix B vectors, QR URI validation, vault round trips, invalid passphrases and ciphertext changes.
