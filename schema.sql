-- Cloudflare D1 SQLite Schema for Pomp Net Mohammad
-- Applied automatically at runtime if POMPNET_DB is bound, or manually via:
-- npx wrangler d1 execute pompnet-db --file=./schema.sql

CREATE TABLE IF NOT EXISTS pompnet_state (
  id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
