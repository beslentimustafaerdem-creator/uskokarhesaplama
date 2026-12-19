CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL,
  email TEXT NOT NULL,
  hash TEXT NOT NULL,
  pv INTEGER NOT NULL DEFAULT 0,
  created TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_username_lower ON users (lower(username));
CREATE UNIQUE INDEX users_email_lower ON users (lower(email));

CREATE TABLE user_data (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  json JSONB NOT NULL,
  updated TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE reset_tokens (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires BIGINT NOT NULL
);

CREATE TABLE attempts (
  id BIGSERIAL PRIMARY KEY,
  k TEXT NOT NULL,
  ts BIGINT NOT NULL
);
CREATE INDEX attempts_k_ts ON attempts (k, ts);
