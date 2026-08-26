import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { IntegrationMapping } from "../types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const mappingPath = path.resolve(__dirname, "../../config/mapping.json");

export function loadMapping(): IntegrationMapping {
  try {
    const raw = readFileSync(mappingPath, "utf-8");
    return JSON.parse(raw) as IntegrationMapping;
  } catch {
    throw new Error(
      `Khong tim thay ${mappingPath}. Copy config/mapping.example.json thanh ` +
        `config/mapping.json va dien id kho/danh muc that truoc khi sync.`,
    );
  }
}
