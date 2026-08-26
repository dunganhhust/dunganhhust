import axios, { AxiosInstance } from "axios";
import { loadConfig } from "../config.js";
import { PancakeCategory, PancakeProduct, PancakeWarehouse } from "../types.js";

/**
 * QUAN TRONG: moi trong may chay agent nay khong co ket noi mang ra ngoai
 * (egress bi chan) nen KHONG the goi truc tiep pos.pages.fm de xac nhan
 * duong dan API. Cac path duoi day theo cau truc cong khai cua Pancake POS
 * Open API (`/shops/{shop_id}/...`, xac thuc bang query `api_key`) nhung
 * BAN CAN doi chieu lai voi tai lieu API chinh thuc trong tai khoan Pancake
 * POS (Cai dat > API) truoc khi dung that, va sua lai o file nay neu khac.
 */
export class PancakeClient {
  private http: AxiosInstance;
  private shopId: number;

  constructor() {
    const config = loadConfig();
    this.shopId = config.pancake.shopId;
    this.http = axios.create({
      baseURL: config.pancake.baseUrl,
      params: { api_key: config.pancake.apiKey },
    });
  }

  async listWarehouses(): Promise<PancakeWarehouse[]> {
    const { data } = await this.http.get(`/shops/${this.shopId}/warehouses`);
    return data.warehouses ?? data;
  }

  async listCategories(): Promise<PancakeCategory[]> {
    const { data } = await this.http.get(`/shops/${this.shopId}/categories`);
    return data.categories ?? data;
  }

  async createCategory(name: string): Promise<PancakeCategory> {
    const { data } = await this.http.post(`/shops/${this.shopId}/categories`, { name });
    return data.category ?? data;
  }

  async listProducts(): Promise<PancakeProduct[]> {
    const { data } = await this.http.get(`/shops/${this.shopId}/products`);
    return data.data ?? data.products ?? data;
  }

  async createProduct(product: PancakeProduct): Promise<PancakeProduct> {
    const { data } = await this.http.post(`/shops/${this.shopId}/products`, { product });
    return data.product ?? data;
  }

  async updateProduct(productId: string, product: Partial<PancakeProduct>): Promise<PancakeProduct> {
    const { data } = await this.http.put(`/shops/${this.shopId}/products/${productId}`, { product });
    return data.product ?? data;
  }
}
