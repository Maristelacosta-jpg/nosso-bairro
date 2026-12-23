import { spawnSync } from "node:child_process";

// Only production Workers Builds deployments may transfer the build secret.
if (process.env.WORKERS_CI === "1" && process.env.WORKERS_CI_BRANCH === "main" && process.env.WRANGLER_COMMAND === "deploy") {
  const password = process.env.ADMIN_PASSWORD;
  if (password !== undefined) {
    if (password.length < 12 || /[\r\n]/.test(password)) {
      console.error("ADMIN_PASSWORD precisa ter pelo menos 12 caracteres e uma única linha.");
      process.exit(1);
    }
    const result = spawnSync("npx", ["--yes", "wrangler@4", "secret", "put", "ADMIN_PASSWORD", "--name", "nosso-bairro"], {
      input: password + "\n",
      encoding: "utf8",
      timeout: 120000,
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env, CI: "true" }
    });
    if (result.status !== 0) {
      console.error("Não foi possível configurar o segredo de produção. Confira a permissão do token de implantação no Cloudflare.");
      process.exit(1);
    }
    console.log("Segredo de gestão configurado na produção.");
  } else {
    console.log("Segredo de build ausente. Mantendo a configuração de produção existente.");
  }
}
