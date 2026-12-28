# Security checklist

Use this list for a security review or for code that handles auth, user input, files, money, or personal data.
This is a review aid, not proof that a system is secure. Always state the scope and the limits of the review.

## Authentication

- [ ] Passwords are stored with a slow, salted hash (for example bcrypt, scrypt, or argon2).
- [ ] Session cookies use HttpOnly, Secure, and SameSite settings.
- [ ] Tokens have a short lifetime and a revoke or refresh path.
- [ ] Login, reset, and verification flows do not reveal whether an account exists.
- [ ] Brute force and enumeration are slowed by rate limits or lockouts.
- [ ] Logout and password change invalidate active sessions or tokens.

## Authorization

- [ ] Every protected route checks authentication.
- [ ] Every record access checks ownership, tenant, or role. Deny by default.
- [ ] Admin and internal routes have a separate access check.
- [ ] IDs in requests cannot be swapped to read another user's data (IDOR).
- [ ] The client is not trusted to send its own role or price.

## Input and output

- [ ] Input is validated for type, length, range, and format on the server.
- [ ] SQL or NoSQL queries use parameters or a safe query builder.
- [ ] Shell commands do not include raw user input.
- [ ] Output is escaped for HTML, attributes, URLs, and scripts.
- [ ] HTML injection points (innerHTML, raw HTML renderers) are avoided or sanitized.
- [ ] File uploads check type, size, name, and storage location.
- [ ] Redirects and links are checked for open-redirect use.
- [ ] Server-side URL fetches are checked for SSRF (allowlist, no internal addresses).

## Request forgery and browser policy

- [ ] State-changing requests have CSRF protection when cookies are used.
- [ ] CORS allows only known origins; no wildcard with credentials.
- [ ] Security headers are set where the stack supports them (CSP, X-Content-Type-Options, frame rules).
- [ ] Error responses do not leak stack traces, queries, or internal host names.

## Secrets and configuration

- [ ] No keys, tokens, passwords, or connection strings in code, tests, fixtures, or docs.
- [ ] Secrets come from environment variables or a secret manager.
- [ ] Only public values use public client environment variables.
- [ ] Debug endpoints and verbose errors are off in production.
- [ ] Default credentials are not used.

## Data protection

- [ ] Personal or sensitive data is collected only when needed.
- [ ] Personal data is not written to logs or error trackers.
- [ ] Transport uses HTTPS in deployed environments.
- [ ] Data at rest has a backup and a retention rule where required.
- [ ] Reports and examples redact real secrets and personal data.

## Dependencies and abuse

- [ ] Lockfiles exist and are committed where the project uses them.
- [ ] New dependencies are approved, maintained, and have a reason.
- [ ] Known vulnerable versions are reported with the advisory reference.
- [ ] Rate limits and size limits exist on expensive or public endpoints.

## Report format

For each finding give: title, severity (CRITICAL, HIGH, MEDIUM, LOW), file and line, evidence, attack path or impact, and a concrete fix.
Separate confirmed findings from risks that need more evidence.
End with: scope reviewed, scope not reviewed, and residual risk.
Never write "the system is secure" or "no vulnerabilities exist".
