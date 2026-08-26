import { GsvClient } from "../clients/gsvClient.js";
import { PancakeClient } from "../clients/pancakeClient.js";
import { GsvItem, PancakeProduct } from "../types.js";
import { loadMapping } from "./loadMapping.js";

/**
 * Dong bo mot chieu: GSV (nguon du lieu ton kho that cua phong kham) ->
 * Pancake POS (kenh ban hang online). Voi moi san pham GSV thuoc cac kho da
 * khai bao trong mapping.json:
 *  - Neu Pancake POS da co san pham voi custom_id = ma GSV -> cap nhat gia +
 *    ton kho theo tung kho da mapping.
 *  - Neu chua co -> tao moi ben Pancake POS.
 *
 * Ly do chon chieu nay: du lieu ton kho/gia goc duoc quan ly that su trong
 * GSV (kho thuoc/vat tu phong kham), Pancake POS chi la kenh hien thi/ban
 * hang tren Facebook/Zalo/TikTok. Neu nghiep vu thuc te nguoc lai, doi cho
 * loadItems()/tim kiem product tren Pancake truoc, GSV sau.
 */
export async function syncProducts(): Promise<void> {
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

  const productByCode = new Map<string, PancakeProduct>();
  for (const product of pancakeProducts) {
    const code = product.variations?.[0]?.custom_id;
    if (code) productByCode.set(code, product);
  }

  let created = 0;
  let updated = 0;
  let skipped = 0;

  for (const item of gsvItems) {
    if (!item.is_active) {
      skipped++;
      continue;
    }

    const variationsWarehouses = Object.entries(mapping.stores)
      .filter(([gsvStoreId]) => item.stock_by_store?.[gsvStoreId] !== undefined)
      .map(([gsvStoreId, pancakeWarehouseId]) => ({
        warehouse_id: pancakeWarehouseId,
        remain_quantity: item.stock_by_store![gsvStoreId],
      }));

    const categoryId = mapping.categories[String(item.inv_item_type_id)];

    const payload: PancakeProduct = {
      name: item.name,
      weight: 0,
      category_ids: categoryId !== undefined ? [categoryId] : undefined,
      variations: [
        {
          custom_id: item.code,
          retail_price: item.inv_unit_base_price,
          variations_warehouses: variationsWarehouses,
        },
      ],
    };

    const existing = productByCode.get(item.code);
    if (existing?.id) {
      await pancake.updateProduct(existing.id, payload);
      updated++;
    } else {
      await pancake.createProduct(payload);
      created++;
    }
  }

  console.log(`Hoan tat sync san pham GSV -> Pancake POS.`);
  console.log(`  Tao moi: ${created} | Cap nhat: ${updated} | Bo qua (khong active): ${skipped}`);
}
