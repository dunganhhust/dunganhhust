// ---- GSV (gsvdtech) ----

export interface GsvStore {
  id: number;
  code: string;
  name: string;
  phone: string | null;
  address: string | null;
  branch_id: number;
  vendor_id: number;
  store_id_parent: number | null;
  is_active: boolean;
}

export interface GsvItemType {
  id: number;
  name: string;
  is_active: boolean;
  vendor_id: number;
}

export interface GsvUnit {
  id: number;
  name: string;
}

export interface GsvItemUnit {
  id: number;
  inv_unit_id: number;
  convert_factor: number;
  current_price: number;
}

export interface GsvItem {
  id: number;
  code: string;
  name: string;
  is_active: boolean;
  is_medicine: boolean;
  inv_item_type_id: number;
  inv_unit_id_base: number;
  inv_unit_base_price: number;
  re_order_quantity: string | number;
  units: GsvItemUnit[];
  // CHUA XAC NHAN: Postman collection goc chi luu request mau, khong co
  // response mau cho /api/inv-item/select-unit nen chua biet chinh xac ten
  // field tra ve so luong ton theo tung kho. Tam dat ten stock_by_store (key
  // la id kho dang string) - goi thu API that va sua lai field nay/logic
  // parse trong gsvClient.listItems() cho khop response thuc te truoc khi
  // dung syncProducts o production.
  stock_by_store?: Record<string, number>;
}

// ---- Pancake POS ----

export interface PancakeWarehouse {
  id: number | string;
  name: string;
}

export interface PancakeCategory {
  id: number;
  name: string;
}

export interface PancakeVariationWarehouseStock {
  warehouse_id: string;
  remain_quantity: number;
}

export interface PancakeVariation {
  id?: string;
  custom_id?: string;
  retail_price?: number;
  weight?: number;
  variations_warehouses?: PancakeVariationWarehouseStock[];
}

export interface PancakeProduct {
  id?: string;
  name: string;
  custom_id?: string;
  weight: number;
  category_ids?: number[];
  variations?: PancakeVariation[];
}

// ---- Mapping (master data lien ket 2 he thong, xem config/mapping.json) ----

export interface IntegrationMapping {
  // id kho GSV (inv-store) -> id warehouse Pancake POS
  stores: Record<string, string>;
  // id nhom san pham GSV (inv-item-type) -> id danh muc Pancake POS
  categories: Record<string, number>;
}
