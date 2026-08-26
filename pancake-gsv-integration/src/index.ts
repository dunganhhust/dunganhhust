import { GsvClient } from "./clients/gsvClient.js";
import { PancakeClient } from "./clients/pancakeClient.js";
import { loadMapping } from "./sync/loadMapping.js";
import { diff } from "./sync/diff.js";
import { syncProducts } from "./sync/syncProducts.js";

async function listGsv(): Promise<void> {
  const gsv = new GsvClient();
  const [stores, itemTypes, units] = await Promise.all([
    gsv.listStores(),
    gsv.listItemTypes(),
    gsv.listUnits(),
  ]);
  console.log("== Kho (inv-store) ==");
  console.table(stores.map((s) => ({ id: s.id, code: s.code, name: s.name, branch_id: s.branch_id })));
  console.log("== Nhom san pham (inv-item-type) ==");
  console.table(itemTypes.map((t) => ({ id: t.id, name: t.name })));
  console.log("== Don vi tinh (inv-unit) ==");
  console.table(units.map((u) => ({ id: u.id, name: u.name })));
}

async function listPancake(): Promise<void> {
  const pancake = new PancakeClient();
  const [warehouses, categories] = await Promise.all([
    pancake.listWarehouses(),
    pancake.listCategories(),
  ]);
  console.log("== Warehouses ==");
  console.table(warehouses);
  console.log("== Categories ==");
  console.table(categories);
}

async function main(): Promise<void> {
  const command = process.argv[2];

  switch (command) {
    case "list:gsv":
      await listGsv();
      break;
    case "list:pancake":
      await listPancake();
      break;
    case "diff":
      await diff();
      break;
    case "sync:products":
      await syncProducts();
      break;
    case "check-mapping":
      console.log(loadMapping());
      break;
    default:
      console.log(
        [
          "Cach dung: tsx src/index.ts <command>",
          "",
          "Commands:",
          "  list:gsv        Liet ke kho / nhom san pham / don vi tinh tu GSV",
          "  list:pancake    Liet ke warehouse / category tu Pancake POS",
          "  diff            So sanh san pham GSV vs Pancake POS (chua sua du lieu)",
          "  sync:products   Dong bo san pham + ton kho tu GSV sang Pancake POS",
          "  check-mapping   In noi dung config/mapping.json dang duoc doc",
        ].join("\n"),
      );
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
