import fs from "fs";
import os from "os";
import path from "path";

export type Config = {
  dbUrl: string;
  currentUserName: string;
};

function getConfigFilePath(): string {
  return path.join(os.homedir(), ".gatorconfig.json");
}

function writeConfig(cfg: Config): void {
  const json = JSON.stringify(
    { db_url: cfg.dbUrl, current_user_name: cfg.currentUserName },
    null,
    2
  );
  fs.writeFileSync(getConfigFilePath(), json);
}

function validateConfig(rawConfig: any): Config {
  if (typeof rawConfig !== "object" || rawConfig === null) {
    throw new Error("invalid config");
  }
  return {
    dbUrl: rawConfig.db_url ?? "",
    currentUserName: rawConfig.current_user_name ?? "",
  };
}

export function setUser(name: string): void {
  const cfg = readConfig();
  cfg.currentUserName = name;
  writeConfig(cfg);
}

export function readConfig(): Config {
  const raw = fs.readFileSync(getConfigFilePath(), "utf-8");
  return validateConfig(JSON.parse(raw));
}
