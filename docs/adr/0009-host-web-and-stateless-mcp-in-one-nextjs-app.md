# Host Web and Stateless MCP in One Next.js App

One Next.js App Router application will host the Web/PWA, authentication
callbacks, core HTTP endpoints, and a stateless `/api/mcp` endpoint, with
Supabase owning persistent state. This avoids operating and deploying a
separate backend for the personal MVP while preserving the option to extract
the MCP or core server if its scaling or runtime needs later diverge.

