import "dotenv/config";

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Thieu bien moi truong ${name}. Xem .env.example.`);
  }
  return value;
}

// Ham (khong phai hang so top-level) de viec doc bien moi truong chi that
// bai khi thuc su can goi API (vd: cac lenh `list:gsv`/`sync:products`),
// khong lam hong lenh hien thi huong dan khi chua co .env.
export function loadConfig() {
  return {
    pancake: {
      baseUrl: process.env.PANCAKE_API_BASE_URL ?? "https://pos.pages.fm/api/v1",
      apiKey: required("PANCAKE_API_KEY"),
      shopId: Number(required("PANCAKE_SHOP_ID")),
    },
    gsv: {
      domain: required("GSV_DOMAIN").replace(/\/+$/, ""),
      apiToken: required("GSV_API_TOKEN"),
      vendorId: Number(required("GSV_VENDOR_ID")),
      branchIds: (process.env.GSV_BRANCH_IDS ?? "")
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
        .map(Number),
    },
  };
}
