-- Skema PostgreSQL untuk Restify
CREATE TABLE IF NOT EXISTS users (
  id           BIGSERIAL PRIMARY KEY,
  google_sub   TEXT UNIQUE NOT NULL,
  email        TEXT UNIQUE NOT NULL,
  nama         TEXT NOT NULL,
  foto         TEXT,
  usia         INT CHECK (usia BETWEEN 10 AND 80),
  gender       TEXT,
  kontak       TEXT,
  keluhan      TEXT,
  profile_done BOOLEAN NOT NULL DEFAULT FALSE,
  consent_at   TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login   TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS sleep_logs (
  id          BIGSERIAL PRIMARY KEY,
  user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tgl         DATE NOT NULL,
  tidur       TIME NOT NULL,
  bangun      TIME NOT NULL,
  kualitas    SMALLINT NOT NULL CHECK (kualitas BETWEEN 1 AND 5),
  aktif_menit INT NOT NULL CHECK (aktif_menit BETWEEN 0 AND 600),
  catatan     TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, tgl)
);
CREATE INDEX IF NOT EXISTS idx_logs_user_tgl ON sleep_logs (user_id, tgl DESC);

ALTER TABLE users ADD COLUMN IF NOT EXISTS prefs JSONB NOT NULL DEFAULT '{}'::jsonb;
CREATE TABLE IF NOT EXISTS articles (
  id         BIGSERIAL PRIMARY KEY,
  kategori   TEXT NOT NULL CHECK (kategori IN ('Tidur','Aktivitas')),
  judul      TEXT NOT NULL,
  ringkas    TEXT NOT NULL,
  isi        TEXT NOT NULL,
  published  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
