import { GsvClient } from "../clients/gsvClient.js";
import { PancakeClient } from "../clients/pancakeClient.js";
import { loadMapping } from "./loadMapping.js";

/**
 * Liet ke san pham co ben GSV (theo cac kho da khai bao trong mapping.json)
 * nhung chua co (chua khop custom_id) ben Pancake POS. Dung de kiem tra
 * truoc khi chay sync:products that.
 */
export async function diff(): Promise<void> {
  const mapping = loadMapping();
  const gsvStoreIds = Object.keys(mapping.stores).map(Number);
  if (gsvStoreIds.length === 0) {
    throw new Error("config/mapping.json chua khai bao kho nao trong 'stores'.");
  }

  const gsv = new GsvClient();
  const pancake = new PancakeClient();

  const [gsvItems, pancakeProducts] = await Promise.all([
    gsv.listItems(gsvStoreIds),
    pancake.listProducts(),
  ]);

  const pancakeCodes = new Set(
    pancakeProducts.flatMap((p) => p.variations?.map((v) => v.custom_id).filter(Boolean) ?? []),
  );

  const missing = gsvItems.filter((item) => !pancakeCodes.has(item.code));

  console.log(`GSV: ${gsvItems.length} san pham | Pancake: ${pancakeProducts.length} san pham`);
  console.log(`Chua duoc tao ben Pancake POS: ${missing.length}`);
  for (const item of missing) {
    console.log(`  - [${item.code}] ${item.name}`);
  }
}
