# Pancake POS <-> GSV (gsvdtech) Integration

Dong bo danh muc san pham va ton kho giua **Pancake POS** (kenh ban hang
Facebook/Zalo/TikTok cua phong kham) va **GSV** (`gsvdtech` - phan mem quan
ly kho / phong kham, ten collection API la `gsv-inv`).

## ⚠️ Canh bao bao mat - doc truoc

File Postman JSON ban cung cap co chua san **mot Bearer token (JWT) con
hieu luc** (issuer `gsvvietnam`, user `pkgsv.admin`, vendor_id `112`, het
han khoang cuoi 2026). Token nay da bi dan truc tiep vao noi dung chat va
**khong duoc dua vao bat ky file nao trong repo nay** (repo dung
`GSV_API_TOKEN` trong `.env`, khong commit).

**Ban nen thu hoi/cap lai token nay ngay** trong he thong quan tri GSV, vi
no da bi lo trong lich su trao doi. Toan bo code trong repo doc token tu
bien moi truong, khong hardcode.

## Kien truc

```
GSV (nguon du lieu ton kho that)  --sync một chieu-->  Pancake POS (kenh ban hang)
```

Gia dinh nghiep vu: **GSV la nguon su that (source of truth)** cho ton kho
va gia von (kho thuoc/vat tu cua phong kham), con Pancake POS la noi hien
thi/ban hang online. Neu thuc te nguoc lai (Pancake POS moi la noi nhap
lieu chinh), can dao lai chieu doc/ghi trong `src/sync/syncProducts.ts`.

| GSV (gsv-inv)                     | Pancake POS                          |
|------------------------------------|---------------------------------------|
| Kho (`inv-store`)                  | Warehouse                             |
| Nhom san pham (`inv-item-type`)    | Category                              |
| Don vi tinh (`inv-unit`)           | Measure group / don vi bien the        |
| San pham (`inv-item`)              | Product + Variation                   |

Mapping id giua 2 he thong (kho <-> warehouse, nhom <-> category) duoc khai
bao thu cong trong `config/mapping.json` (xem
`config/mapping.example.json`) - **khong** tu dong doan theo ten de tranh
gop nham chi nhanh/danh muc.

## Cai dat

```bash
cd pancake-gsv-integration
npm install
cp .env.example .env       # dien PANCAKE_API_KEY, GSV_API_TOKEN, ...
cp config/mapping.example.json config/mapping.json   # dien id kho/danh muc that
```

Cac lenh:

```bash
npm run list:gsv        # xem danh sach kho / nhom san pham / don vi tinh ben GSV
npm run list:pancake    # xem danh sach warehouse / category ben Pancake POS
npm run diff            # so sanh, KHONG ghi du lieu - dung de kiem tra truoc
npm run sync:products   # dong bo that: tao/cap nhat san pham + ton kho ben Pancake POS
```

## Nhung diem CAN XAC NHAN LAI truoc khi dung o production

Moi truong build code nay khong co ket noi mang ra ngoai nen khong the goi
thu truc tiep 2 API de kiem chung tung byte response. Da co nhung phan sau
can nguoi trien khai xac nhan lai:

1. **`src/clients/pancakeClient.ts`** - duong dan REST
   (`/shops/{shop_id}/products`, `/warehouses`, `/categories`, xac thuc qua
   query `api_key`) duoc dung theo cau truc pho bien cua Pancake POS Open
   API, **chua duoc goi thu de xac nhan tuyet doi**. Doi chieu voi tai lieu
   API trong tai khoan Pancake POS (Cai dat > API) va sua lai neu khac.
2. **`GsvItem.stock_by_store`** (`src/types.ts`, dung trong
   `src/clients/gsvClient.ts` va `src/sync/syncProducts.ts`) - Postman
   collection ban gui chi co request mau cho
   `GET /api/inv-item/select-unit`, khong co response mau, nen ten field tra
   ve so luong ton theo tung kho la **gia dinh tam thoi**, can goi thu API
   that va sua lai cho khop.
3. **Domain GSV** (bien `{{domain}}` trong Postman collection dang de
   trong) - dien gia tri that vao `GSV_DOMAIN` trong `.env`.

Cac endpoint con lai cua GSV (`inv-store`, `inv-item-type`, `inv-unit`,
`inv-item` create/update/delete) duoc chep chinh xac tu Postman collection
nen do tin cay cao hon.

## Cau truc thu muc

```
src/
  config.ts            doc & validate bien moi truong
  types.ts             kieu du lieu 2 phia + mapping
  clients/
    gsvClient.ts        wrapper goi API GSV (inv-store, inv-item-type, inv-unit, inv-item)
    pancakeClient.ts     wrapper goi API Pancake POS (warehouses, categories, products)
  sync/
    loadMapping.ts       doc config/mapping.json
    diff.ts              so sanh du lieu 2 he thong (read-only)
    syncProducts.ts       dong bo san pham + ton kho GSV -> Pancake POS
  index.ts              CLI entrypoint
config/
  mapping.example.json  mau file mapping id kho/danh muc giua 2 he thong
```
