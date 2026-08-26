import axios, { AxiosInstance } from "axios";
import { loadConfig } from "../config.js";
import { GsvItem, GsvItemType, GsvStore, GsvUnit } from "../types.js";

// Cac endpoint duoi day duoc lay chinh xac tu Postman collection "gsv-inv"
// (schema.getpostman.com/json/collection/v2.1.0) do nguoi dung cung cap.

export class GsvClient {
  private http: AxiosInstance;

  constructor() {
    const config = loadConfig();
    this.http = axios.create({
      baseURL: config.gsv.domain,
      headers: {
        authorization: `Bearer ${config.gsv.apiToken}`,
        "content-type": "application/json",
      },
    });
  }

  // ---- Kho (inv-store) ----

  async listStores(): Promise<GsvStore[]> {
    const { data } = await this.http.get("/api/inv-store");
    return data;
  }

  async createStore(store: Omit<GsvStore, "id">): Promise<GsvStore> {
    const { data } = await this.http.post("/api/inv-store", store);
    return data;
  }

  async updateStore(store: GsvStore): Promise<GsvStore> {
    const { data } = await this.http.put("/api/inv-store", store);
    return data;
  }

  async deleteStore(id: number): Promise<void> {
    await this.http.delete(`/api/inv-store/${id}`);
  }

  // ---- Nhom san pham (inv-item-type) ----

  async listItemTypes(): Promise<GsvItemType[]> {
    const { data } = await this.http.get("/api/inv-item-type");
    return data;
  }

  async createItemType(itemType: Omit<GsvItemType, "id">): Promise<GsvItemType> {
    const { data } = await this.http.post("/api/inv-item-type", itemType);
    return data;
  }

  async updateItemType(itemType: GsvItemType): Promise<GsvItemType> {
    const { data } = await this.http.put("/api/inv-item-type", itemType);
    return data;
  }

  async deleteItemType(id: number): Promise<void> {
    await this.http.delete(`/api/inv-item-type/${id}`);
  }

  // ---- Don vi tinh (inv-unit) ----

  async listUnits(): Promise<GsvUnit[]> {
    const { data } = await this.http.get("/api/inv-unit");
    return data;
  }

  // ---- San pham (inv-item) ----

  // CHUA XAC NHAN: response shape cua endpoint nay chua duoc kiem chung (xem
  // ghi chu tai GsvItem.stock_by_store trong types.ts).
  async listItems(storeIds: number[]): Promise<GsvItem[]> {
    const { data } = await this.http.get("/api/inv-item/select-unit", {
      params: { inv_store_ids: storeIds },
      // Postman collection gui inv_store_ids nhieu lan (repeat key) thay vi
      // mang phan cach dau phay - axios can paramsSerializer de match.
      paramsSerializer: {
        serialize: (params) =>
          Object.entries(params)
            .flatMap(([key, value]) =>
              Array.isArray(value) ? value.map((v) => `${key}=${v}`) : [`${key}=${value}`],
            )
            .join("&"),
      },
    });
    return data;
  }

  async upsertItem(item: Partial<GsvItem> & { code: string; name: string }): Promise<GsvItem> {
    const { data } = await this.http.put("/api/inv-item", item);
    return data;
  }

  async deleteItem(id: number): Promise<void> {
    await this.http.delete(`/api/inv-item/${id}`);
  }
}
