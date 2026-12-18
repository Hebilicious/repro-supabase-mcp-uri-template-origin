# Reproduction: `matchUriTemplate` ignores scheme, host, and port

Minimal reproduction for `@supabase/mcp-utils@0.12.0`.

## Problem

`matchUriTemplate` in `packages/mcp-utils/src/util.ts` compares only `url.pathname`. It ignores scheme, host, and port. During `resources/read`, a URI from another origin matches a template that has the same path.

## Reproduce

Run:

```sh
npm install && npm run repro
```

## Expected result

- `http://example.com/users/123` matches `http://example.com/users/{userId}`.
- `http://evil.example/users/123`, `https://example.com/users/123`, and `http://example.com:8080/users/123` return a resource-not-found error.
- The command exits with code `0`.

## Actual result

With `@supabase/mcp-utils@0.12.0`, all three mismatched URIs match the template and return `{"userId":"123"}`. The command exits with code `1`.
