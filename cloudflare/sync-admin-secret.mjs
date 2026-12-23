import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";

if (process.env.WORKERS_CI === "1" && process.env.WORKERS_CI_BRANCH === "main" && process.env.WRANGLER_COMMAND === "deploy") {
  const password = process.env.ADMIN_PASSWORD;
  let state = "not_set";
  if (password !== undefined) {
    if (password.length < 12 || /[\r\n]/.test(password)) {
      state = "too_short";
    } else {
      const result = spawnSync("npx", ["--yes", "wrangler@4", "secret", "put", "ADMIN_PASSWORD", "--name", "nosso-bairro"], {
        input: password + "\n", encoding: "utf8", timeout: 120000,
        stdio: ["pipe", "pipe", "pipe"], env: { ...process.env, CI: "true" }
      });
      state = result.status === 0 ? "synced" : "sync_failed";
    }
  }
  writeFileSync(new URL("./build-status.json", import.meta.url), JSON.stringify({ state }));
  console.log("Estado da configuração de gestão: " + state);
}
