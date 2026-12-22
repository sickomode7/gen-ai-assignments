#!/usr/bin/env bash
set -euo pipefail

read -r -p "Atlas database username: " DB_USERNAME
read -r -s -p "Atlas database password (hidden): " DB_PASSWORD
printf '\n'
read -r -s -p "Gemini API key (hidden): " GEMINI_API_KEY
printf '\n'

if [[ -z "$DB_USERNAME" || -z "$DB_PASSWORD" || -z "$GEMINI_API_KEY" ]]; then
  echo "Username, password and API key are all required." >&2
  exit 1
fi

export DB_USERNAME DB_PASSWORD GEMINI_API_KEY
node --input-type=module <<'NODE'
import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const encode = (value) => encodeURIComponent(value).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
const user = encode(process.env.DB_USERNAME);
const password = encode(process.env.DB_PASSWORD);
const hosts = [
  "ac-7mg8yks-shard-00-00.owir0us.mongodb.net:27017",
  "ac-7mg8yks-shard-00-01.owir0us.mongodb.net:27017",
  "ac-7mg8yks-shard-00-02.owir0us.mongodb.net:27017",
].join(",");
const databases = ["studypilot", "interview_prep", "project_review"];

for (const [index, name] of ["assignment-01", "assignment-02", "assignment-03"].entries()) {
  const serverDir = path.join(root, "week-2", name, "server");
  mkdirSync(serverDir, { recursive: true });
  const mongoUri = `mongodb://${user}:${password}@${hosts}/${databases[index]}?ssl=true&replicaSet=atlas-11mhmp-shard-0&authSource=admin`;
  const contents = [
    `MONGO_URI=${mongoUri}`,
    `GEMINI_API_KEY=${process.env.GEMINI_API_KEY}`,
    "GEMINI_MODEL=gemini-3.5-flash-lite",
    `PORT=${[8006, 8012, 8013][index]}`,
    ...(index === 0 ? ["CLIENT_ORIGIN=http://localhost:5173"] : []),
    "",
  ].join("\n");
  const envFile = path.join(serverDir, ".env");
  writeFileSync(envFile, contents, { mode: 0o600 });
  chmodSync(envFile, 0o600);
}

console.log("Created three local server .env files with restricted permissions.");
NODE

unset DB_USERNAME DB_PASSWORD GEMINI_API_KEY
