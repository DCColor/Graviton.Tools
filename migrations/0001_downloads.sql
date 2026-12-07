-- Trial downloads: one row per download, so repeat downloads are counted.
-- email is normalized (trim + lowercase) to match the license server's normalizeEmail.
-- Stores nothing else: no IP address, no user agent.
CREATE TABLE downloads (
  id               INTEGER PRIMARY KEY,
  email            TEXT    NOT NULL,
  product          TEXT    NOT NULL,
  platform         TEXT    NOT NULL,
  marketing_opt_in INTEGER NOT NULL DEFAULT 0,
  ref              TEXT,
  created_at       TEXT    NOT NULL -- ISO 8601 UTC, e.g. 2026-12-07T20:15:00Z
);

CREATE INDEX idx_downloads_product_created_at ON downloads (product, created_at);
CREATE INDEX idx_downloads_email ON downloads (email);
