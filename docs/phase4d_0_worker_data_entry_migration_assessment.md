# Phase 4D-0: Worker Data Entry Migration Assessment

**Status**: COMPLETED  
**Role**: Senior Full-Stack Architect & Migration Engineer  
**Date**: September 6, 2026  
**Document Target**: `docs/phase4d_0_worker_data_entry_migration_assessment.md`  
**Execution Type**: READ / ANALYZE / DOCUMENT ONLY  
**Production Code Modified**: 0  
**Database Migrations Created**: 0  

---

## 1. Executive Summary

Phase 4D-0 serves as the architectural foundation and migration assessment for worker data-entry workflows in the `ProcessMonitoring` system. The project goal is migrating worker-facing operational data entry from legacy Django server-rendered templates (`Working/templates/*.html`) to a modern React 18 SPA (`frontend/src/`) backed by Django REST Framework (DRF) APIs (`Working/api/`), while maintaining 100% business logic parity, strict ownership boundaries, data integrity, and complete reversibility.

This assessment analyzed every worker role, legacy URL, view function, form class, JavaScript helper, model, and existing DRF endpoint in the codebase. All worker workflows were fully identified across Cutting (`NHA_CAT`), Sewing/Production Line (`BASIC`), Quality Control (`KCS`), Finishing (`HOAN_THIEN`), Exceptions Tracking (`HOAN_THIEN`), and Warehouse/Inventory (`KHO`).

### Key Assessment Takeaways:
1. **Authoritative Roles Identified**: The system relies on 8 distinct roles defined in `AppUser.ROLE_CHOICES`. Five are operational worker roles (`NHA_CAT`, `BASIC`, `KCS`, `HOAN_THIEN`, `KHO`), and three are administrative/supervisory roles (`QUAN_LY`, `PREMIUM`, `KE_TOAN`).
2. **Existing DRF API Baseline**: Core ViewSets for the four production stages and finishing exceptions already exist in `Working/api/views.py` (`CutReportViewSet`, `ProcessReportViewSet`, `KcsReportViewSet`, `FinishingReportViewSet`, `DefectReturnReportViewSet`, `SampleTakeReportViewSet`), established during earlier architecture phases.
3. **Identified Gaps for Worker Entry**:
   - Permission classes currently enforce strict equality (`user.role == 'NHA_CAT'`), blocking `PREMIUM` and `QUAN_LY` from creating records on behalf of workers (a feature supported in legacy Django views).
   - ViewSet querysets currently return all records to any worker, whereas legacy views strictly scope lists to `nguoi_nhap=current_user` for workers.
   - Serializers lack validation to ensure that `ma_hang` exists and that `mau` is a valid color for that product.
4. **Domain Separation for KHO**: Warehouse operations (`KHO`) reside in the `Inventory` app (`MaterialReceipt`, `MaterialIssue`). In Phase 4C-2, the Inventory Summary dashboard was migrated to React. Worker data entry for KHO is logically partitioned into its own phase (`Phase 4D-6`) to isolate production line workflows from warehouse inventory workflows.
5. **Final Assessment Verdict**: **READY**. The system architecture is thoroughly understood, gaps are classified with surgical precision, and a phased implementation roadmap (Phase 4D-1 through Phase 4D-7) has been formulated.

---

## 2. Scope

### In-Scope:
- Comprehensive code audit of all worker-facing data-entry workflows in `Working/` and `Inventory/`.
- Deep analysis of forms (`Working/forms.py`, `Inventory/forms.py`), models (`Working/models.py`, `Inventory/models.py`), views (`Working/views.py`, `Inventory/views.py`), and templates (`Working/templates/*.html`).
- Evaluation of client-side scripts (`cascade_select.js`, `numeric_input.js`, `excel_filter.js`).
- Audit of existing REST APIs (`Working/api/`), serializers, permissions, and filters.
- Assessment of ownership (`nguoi_nhap`), authorization matrices, concurrency risks, and data integrity safeguards.
- Formulation of an incremental, gated Phase 4D roadmap.

### Out-of-Scope (Strictly Enforced):
- Creating React worker forms or components.
- Modifying existing React worker pages (e.g., `WorkingPlaceholder.jsx`).
- Creating new production APIs or modifying existing backend code.
- Modifying database schemas or creating Django migrations.
- Deleting, modifying, or decommissioning any legacy Django template, view, or URL.

---

## 3. Project Architecture Context

The `ProcessMonitoring` system is transitioning from a monolithic Django Template architecture to a decoupled React SPA + Django REST Framework architecture:

```text
LEGACY WORKER ARCHITECTURE:
Django Templates (web.html, cut_web.html, etc.)
        ↓ POST (Form / Session Cookie)
Django Views (web_view, cut_web_view, etc.)
        ↓
Django Forms (ProcessForm, CutForm, etc.) / clean() validation
        ↓
Django Models (ProcessReport, CutReport, AppUser)
        ↓
MySQL Database (XAMPP / Production MySQL)

TARGET REACT WORKER ARCHITECTURE:
React Worker UI (Vite / React 18 / Custom Hooks)
        ↓ HTTP POST/PUT/DELETE (JSON via fetchAPI + Session Auth)
Django REST Framework (CutReportViewSet, ProcessReportViewSet, etc.)
        ↓
DRF Serializers & Custom Validators (Product-Color Cascade validation)
        ↓
Django Service Layer (Working/services.py - Cumulative calculations)
        ↓
Django Models (ProcessReport, CutReport, AppUser - with on_delete=PROTECT)
        ↓
MySQL Database
```

### Architectural Principles Applied:
- **Actual Code Is Authoritative**: Discrepancies between historical documentation and live code are resolved in favor of the active codebase.
- **Backend Is the Security Boundary**: Client-side UI checks and role guards are UX enhancements only. Actual access control, ownership verification, and data validation are strictly enforced by Django viewsets and permissions.
- **Business Logic Resides in Django**: Calculations (cumulative totals, ceiling quantities for exceptions, stock balance) remain centralized in Django services (`Working/services.py`, `Inventory/services.py`).
- **Parallel Operation & Zero Downtime**: Legacy views and URLs remain 100% active until React forms are built, tested, verified end-to-end, and approved.

---

## 4. Worker Role Inventory

Based on `Working/models.py` (`AppUser.ROLE_CHOICES`), the system recognizes eight distinct user roles:

| Role Code | Display Name (Vietnamese) | Role Type | Operational Responsibility | Approved Required? |
| :--- | :--- | :--- | :--- | :---: |
| `BASIC` | Sản xuất | Worker | Chuyền may: Nhập sản lượng 7 công đoạn (BTP $\rightarrow$ Hoàn thiện) | Yes (`is_approved=True`) |
| `NHA_CAT` | Nhà cắt | Worker | Tổ cắt: Nhập sản lượng cắt chính, lót, mex, bông | Yes (`is_approved=True`) |
| `KCS` | KCS | Worker | Kiểm tra chất lượng: Nhập qua tay, đạt, lỗi, tổng đạt | Yes (`is_approved=True`) |
| `HOAN_THIEN` | Hoàn thiện | Worker | Hoàn thiện: Nhập thẻ bài, gấp hàng, treo/đóng thùng; Trả hàng lỗi & Lấy mẫu | Yes (`is_approved=True`) |
| `KHO` | Kho | Worker | Quản lý kho: Ghi nhận nhập kho nguyên phụ liệu, xuất kho nhanh | Yes (`is_approved=True`) |
| `KE_TOAN` | Kế toán | Admin / Viewer | Xem dashboard tiến độ, theo dõi kho, đối soát dữ liệu | Yes (`is_approved=True`) |
| `QUAN_LY` | Quản lý | Management | Giám sát toàn bộ tổ/chuyền, nhập liệu/sửa/xoá thay công nhân, xem dashboard | Yes (`is_approved=True`) |
| `PREMIUM` | Cao cấp (Admin) | Superadmin | Quản trị viên cao nhất: Quản lý tài khoản, cấu hình mã hàng/màu, toàn quyền CRUD | Yes (`is_approved=True`) |

> **Note**: An unapproved account (`is_approved=False`) is blocked at authentication middleware (`auth_utils.py`) regardless of role.

---

## 5. Complete Worker Workflow Inventory

The audit revealed six distinct operational worker workflows:

### Workflow 1: Tổ Cắt (`NHA_CAT`)
- **Data Entry**: Worker enters daily cutting output for 4 part categories (`cat_chinh`, `cat_lot`, `cat_mex`, `cat_bong`) for a specified product (`ma_hang`) and color (`mau`).
- **History View**: Worker views the last 50 cutting reports entered by themselves, with cumulative totals and order quantity.
- **Edit/Delete**: Worker can modify or delete only their own records. Management can edit/delete any record.
- **Export**: Worker/Manager can export cutting records to styled Excel.

### Workflow 2: Chuyền May / Sản Xuất (`BASIC`)
- **Data Entry**: Worker enters daily production for a specific workshop (`xuong`), team (`to`), labor count (`so_luong_ld`), product (`ma_hang`), and color (`mau`). Tracks 7 linear stages: `nhan_btp` $\rightarrow$ `vao_chuyen` $\rightarrow$ `giua_chuyen` $\rightarrow$ `ra_chuyen` $\rightarrow$ `thu_hoa` $\rightarrow$ `la_thanh_pham` $\rightarrow$ `nhap_hoan_thien`. Size is hardcoded to `"N/A"`.
- **History View**: Worker views their own last 50 production reports with cumulative stage totals and order quantities.
- **Edit/Delete**: Scoped strictly to record owner or management.
- **Export**: Generates Excel export of sewing stage reports.

### Workflow 3: Kiểm Tra Chất Lượng (`KCS`)
- **Data Entry**: Worker records inspection counts for workshop (`xuong`), team (`to`), product (`ma_hang`), color (`mau`): `qua_tay` (inspected), `dat` (passed), `loi` (defect), `tong_dat` (cumulative passed).
- **History View**: Worker views their own records; Management can filter by inspector (`u_id`) and date range (`from_date`, `to_date`).
- **Edit/Delete**: Scoped strictly to owner or management.
- **Export**: Generates Excel report of inspection history.

### Workflow 4: Hoàn Thiện Chuẩn (`HOAN_THIEN`)
- **Data Entry**: Worker logs daily packaging and finishing quantities for product (`ma_hang`), color (`mau`): `the_bai` (tagging), `gap_hang` (folding), `treo_dong_thung` (hanging/cartoning).
- **History View**: Worker views their own finishing records with cumulative numbers and total quantity delivered from sewing (`tong_nhap_hoan_thien`).
- **Edit/Delete**: Scoped to record owner or management.
- **Export**: Generates Excel report.

### Workflow 5: Hoàn Thiện Thao Tác Ngoại Lệ (`HOAN_THIEN`)
- **Sub-Workflow 5A (Trả Hàng Lỗi - Defect Returns)**:
  - Worker creates defect return ticket (`DefectReturnReport`) specifying date (`ngay_tra`), product, color, workshop, team, and return quantity (`so_luong_tra`).
  - System computes pending count: `so_luong_treo = so_luong_tra - so_luong_nhan_lai`.
  - Worker receives repaired goods back (`defect_receive_back_view`): logs quantity, receipt date, optional note, creates `DefectReceiveLog`, and increments `so_luong_nhan_lai`.
- **Sub-Workflow 5B (Lấy Hàng Mẫu - Sample Taking)**:
  - Worker creates sample takeout ticket (`SampleTakeReport`) specifying date, product, color, taker name (`nguoi_lay_choice` or `nguoi_lay_khac`), and sample quantity (`so_luong_lay`).
  - System computes pending count: `so_luong_treo = so_luong_lay - so_luong_nhan_lai`.
  - Worker receives samples back (`sample_receive_back_view`): logs quantity, receipt date, note, creates `SampleReceiveLog`, and increments `so_luong_nhan_lai`.
- **Sub-Workflow 5C (Xem Tồn Kho)**: Read-only tab rendering material inventory summary.

### Workflow 6: Quản Lý Kho (`KHO`)
- **Material Receipt**: Worker logs incoming materials via `MaterialReceiptForm` (`ma_hang`, `mau`, `ten_vat_tu`, `don_vi`, `so_luong_thuc_nhan`, etc.).
- **Quick Material Issue**: Worker issues material directly from inventory summary (`quick_issue_view`).
- **Receipt & Issue History / Edit / Delete**: Managed in `Inventory/urls.py` with scoped permissions (`is_authorized: KHO, PREMIUM, QUAN_LY, KE_TOAN`).

---

## 6. Legacy Route Inventory

| Role | Feature / Workflow | Legacy URL | HTTP Method | Target Model | Template | View Function | Form Class |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `BASIC` | Sewing Entry | `/` | GET, POST | `ProcessReport` | `web.html` | `web_view` | `ProcessForm` |
| `BASIC` | Sewing History | `/list/` | GET | `ProcessReport` | `list.html` | `list_view` | N/A |
| `BASIC` | Sewing Edit | `/edit/<id>/` | GET, POST | `ProcessReport` | `edit.html` | `edit_view` | `ProcessForm` |
| `BASIC` | Sewing Delete | `/delete/<id>/` | POST | `ProcessReport` | N/A (Redirect) | `delete_report_view` | N/A |
| `BASIC` | Sewing Export | `/export-excel/` | GET | `ProcessReport` | N/A (Binary) | `export_excel_view` | N/A |
| `NHA_CAT` | Cutting Entry | `/cut/` | GET, POST | `CutReport` | `cut_web.html` | `cut_web_view` | `CutForm` |
| `NHA_CAT` | Cutting History | `/cut/list/` | GET | `CutReport` | `cut_list.html` | `cut_list_view` | N/A |
| `NHA_CAT` | Cutting Edit | `/cut/edit/<id>/` | GET, POST | `CutReport` | `cut_edit.html` | `cut_edit_view` | `CutForm` |
| `NHA_CAT` | Cutting Delete | `/cut/delete/<id>/` | POST | `CutReport` | N/A (Redirect) | `cut_delete_report_view`| N/A |
| `NHA_CAT` | Cutting Export | `/cut/export-excel/` | GET | `CutReport` | N/A (Binary) | `cut_export_excel_view` | N/A |
| `KCS` | KCS Entry | `/kcs/` | GET, POST | `KcsReport` | `kcs_web.html` | `kcs_web_view` | `KcsForm` |
| `KCS` | KCS History | `/kcs/list/` | GET | `KcsReport` | `kcs_list.html` | `kcs_list_view` | N/A |
| `KCS` | KCS Edit | `/kcs/edit/<id>/` | GET, POST | `KcsReport` | `kcs_edit.html` | `kcs_edit_view` | `KcsForm` |
| `KCS` | KCS Delete | `/kcs/delete/<id>/` | POST | `KcsReport` | N/A (Redirect) | `kcs_delete_report_view`| N/A |
| `KCS` | KCS Export | `/kcs/export-excel/` | GET | `KcsReport` | N/A (Binary) | `kcs_export_excel_view` | N/A |
| `HOAN_THIEN` | Finishing Entry | `/finishing/` | GET, POST | `FinishingReport` | `finishing_web.html` | `finishing_web_view` | `FinishingForm` |
| `HOAN_THIEN` | Finishing History | `/finishing/list/` | GET | `FinishingReport` | `finishing_list.html`| `finishing_list_view` | N/A |
| `HOAN_THIEN` | Finishing Edit | `/finishing/edit/<id>/` | GET, POST | `FinishingReport` | `finishing_edit.html`| `finishing_edit_view` | `FinishingForm` |
| `HOAN_THIEN` | Finishing Delete | `/finishing/delete/<id>/`| POST | `FinishingReport` | N/A (Redirect) | `finishing_delete_report_view` | N/A |
| `HOAN_THIEN` | Exceptions Management | `/finishing/ngoai-le/` | GET, POST | `DefectReturnReport`, `SampleTakeReport` | `hoan_thien_ngoai_le.html` | `finishing_ngoai_le_view` | `DefectReturnForm`, `SampleTakeForm` |
| `HOAN_THIEN` | Receive Defect Back | `/finishing/tra-hang/nhan-lai/<id>/` | POST | `DefectReceiveLog`, `DefectReturnReport` | N/A (Redirect) | `defect_receive_back_view` | Inline POST |
| `HOAN_THIEN` | Receive Sample Back | `/finishing/lay-mau/nhan-lai/<id>/` | POST | `SampleReceiveLog`, `SampleTakeReport` | N/A (Redirect) | `sample_receive_back_view` | Inline POST |
| `KHO` | Material Receipt Entry | `/inventory/nhap/` | GET, POST | `MaterialReceipt` | `Inventory/receipt_web.html` | `receipt_web_view` | `MaterialReceiptForm` |
| `KHO` | Quick Material Issue | `/inventory/quick-issue/` | POST | `MaterialIssue` | N/A (Redirect) | `quick_issue_view` | Inline POST |

---

## 7. Worker Form Field Inventory

### 7.1. ProcessForm (Sewing / Chuyền May - `BASIC`)
| Field Name | HTML / Input Type | Required | Default | Source / Options | Validation Rule | Model Field | Editable | Notes |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| `ngay_lam_viec` | `date` | Yes | Today | User input | Valid date | `ngay_lam_viec` (DateField) | Yes | Displayed with `entry-input-date` |
| `xuong` | `number` | Yes | 0 | User input | Integer $\ge 1$ | `xuong` (PositiveIntegerField) | Yes | Error if 0 or empty |
| `to` | `number` | Yes | 0 | User input | Integer $\ge 1$ | `to` (PositiveIntegerField) | Yes | Error if 0 or empty |
| `so_luong_ld` | `number` | No | 0 | User input | Integer $\ge 0$ | `so_luong_ld` (PositiveIntegerField) | Yes | Default 0 |
| `ma_hang` | `select` | Yes | `""` | `Product.objects.all()` | Must exist in `config` | `ma_hang` (CharField) | Yes | Populated by `cascade_select.js` |
| `mau` | `select` | Yes | `""` | `product.colors.all()` | Must belong to `ma_hang` | `mau` (CharField) | Yes | Cascades from `ma_hang` |
| `co` | `hidden` | No | `"N/A"` | Fixed string | None | `size` (CharField) | No | Always forced to `"N/A"` |
| `nhan_btp` | `number` | No | 0 | User input | Integer $\ge 0$ | `nhan_btp` (PositiveIntegerField) | Yes | Stage 1 |
| `vao_chuyen` | `number` | No | 0 | User input | Integer $\ge 0$ | `vao_chuyen` (PositiveIntegerField) | Yes | Stage 2 |
| `giua_chuyen` | `number` | No | 0 | User input | Integer $\ge 0$ | `giua_chuyen` (PositiveIntegerField)| Yes | Stage 3 |
| `ra_chuyen` | `number` | No | 0 | User input | Integer $\ge 0$ | `ra_chuyen` (PositiveIntegerField) | Yes | Stage 4 |
| `thu_hoa` | `number` | No | 0 | User input | Integer $\ge 0$ | `thu_hoa` (PositiveIntegerField) | Yes | Stage 5 |
| `la_thanh_pham` | `number` | No | 0 | User input | Integer $\ge 0$ | `la_thanh_pham` (PositiveIntegerField)| Yes | Stage 6 |
| `nhap_hoan_thien` | `number` | No | 0 | User input | Integer $\ge 0$ | `nhap_hoan_thien` (PositiveIntegerField)| Yes | Stage 7 (Span 2 in grid) |

### 7.2. CutForm (Cutting / Tổ Cắt - `NHA_CAT`)
| Field Name | HTML / Input Type | Required | Default | Source / Options | Validation Rule | Model Field | Editable | Notes |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| `ngay_lam_viec` | `date` | Yes | Today | User input | Valid date | `ngay_lam_viec` (DateField) | Yes | Date of cutting work |
| `ma_hang` | `select` | Yes | `""` | `Product.objects.all()` | Must exist in `config` | `ma_hang` (CharField) | Yes | Cascades to `mau` |
| `mau` | `select` | Yes | `""` | `product.colors.all()` | Must belong to `ma_hang` | `mau` (CharField) | Yes | Cascaded color |
| `cat_chinh` | `number` | No | 0 | User input | Integer $\ge 0$ | `cat_chinh` (PositiveIntegerField) | Yes | Main fabric cut |
| `cat_lot` | `number` | No | 0 | User input | Integer $\ge 0$ | `cat_lot` (PositiveIntegerField) | Yes | Lining fabric cut |
| `cat_mex` | `number` | No | 0 | User input | Integer $\ge 0$ | `cat_mex` (PositiveIntegerField) | Yes | Interlining/mex cut |
| `cat_bong` | `number` | No | 0 | User input | Integer $\ge 0$ | `cat_bong` (PositiveIntegerField) | Yes | Padding/cotton cut |

### 7.3. KcsForm (Quality Control - `KCS`)
| Field Name | HTML / Input Type | Required | Default | Source / Options | Validation Rule | Model Field | Editable | Notes |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| `ngay_lam_viec` | `date` | Yes | Today | User input | Valid date | `ngay_lam_viec` (DateField) | Yes | Work date |
| `xuong` | `number` | Yes | 0 | User input | Integer $\ge 1$ | `xuong` (PositiveIntegerField) | Yes | Workshop number |
| `to` | `number` | Yes | 0 | User input | Integer $\ge 1$ | `to` (PositiveIntegerField) | Yes | Team number |
| `ma_hang` | `select` | Yes | `""` | `Product.objects.all()` | Must exist in `config` | `ma_hang` (CharField) | Yes | Cascade root |
| `mau` | `select` | Yes | `""` | `product.colors.all()` | Must belong to `ma_hang` | `mau` (CharField) | Yes | Cascade child |
| `qua_tay` | `number` | No | 0 | User input | Integer $\ge 0$ | `qua_tay` (PositiveIntegerField) | Yes | Inspected count |
| `dat` | `number` | No | 0 | User input | Integer $\ge 0$ | `dat` (PositiveIntegerField) | Yes | Passed count |
| `loi` | `number` | No | 0 | User input | Integer $\ge 0$ | `loi` (PositiveIntegerField) | Yes | Defect count |
| `tong_dat` | `number` | No | 0 | User input | Integer $\ge 0$ | `tong_dat` (PositiveIntegerField) | Yes | Cumulative passed count |

### 7.4. FinishingForm (Finishing - `HOAN_THIEN`)
| Field Name | HTML / Input Type | Required | Default | Source / Options | Validation Rule | Model Field | Editable | Notes |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| `ngay_lam_viec` | `date` | Yes | Today | User input | Valid date | `ngay_lam_viec` (DateField) | Yes | Work date |
| `ma_hang` | `select` | Yes | `""` | `Product.objects.all()` | Must exist in `config` | `ma_hang` (CharField) | Yes | Cascade root |
| `mau` | `select` | Yes | `""` | `product.colors.all()` | Must belong to `ma_hang` | `mau` (CharField) | Yes | Cascade child |
| `the_bai` | `number` | No | 0 | User input | Integer $\ge 0$ | `the_bai` (PositiveIntegerField) | Yes | Tagging count |
| `gap_hang` | `number` | No | 0 | User input | Integer $\ge 0$ | `gap_hang` (PositiveIntegerField) | Yes | Folding count |
| `treo_dong_thung`| `number` | No | 0 | User input | Integer $\ge 0$ | `treo_dong_thung` (PositiveIntegerField)| Yes | Hanging/boxing count |

### 7.5. DefectReturnForm (Trả Hàng Lỗi - `HOAN_THIEN`)
| Field Name | HTML / Input Type | Required | Default | Source / Options | Validation Rule | Model Field | Editable | Notes |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| `ngay_tra` | `date` | Yes | Today | User input | Valid date | `ngay_tra` (DateField) | Yes | Return date |
| `xuong` | `number` | Yes | 0 | User input | Integer $\ge 1$ | `xuong` (PositiveIntegerField) | Yes | Target workshop |
| `to` | `number` | Yes | 0 | User input | Integer $\ge 1$ | `to` (PositiveIntegerField) | Yes | Target team |
| `ma_hang` | `select` | Yes | `""` | `Product.objects.all()` | Must exist in `config` | `ma_hang` (CharField) | Yes | Cascade root |
| `mau` | `select` | Yes | `""` | `product.colors.all()` | Must belong to `ma_hang` | `mau` (CharField) | Yes | Cascade child |
| `so_luong_tra` | `number` | Yes | 0 | User input | Integer $\ge 1$ | `so_luong_tra` (PositiveIntegerField) | Yes | Quantity sent back for repairs |

### 7.6. SampleTakeForm (Lấy Hàng Mẫu - `HOAN_THIEN`)
| Field Name | HTML / Input Type | Required | Default | Source / Options | Validation Rule | Model Field | Editable | Notes |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| `ngay_lay` | `date` | Yes | Today | User input | Valid date | `ngay_lay` (DateField) | Yes | Sample date |
| `ma_hang` | `select` | Yes | `""` | `Product.objects.all()` | Must exist in `config` | `ma_hang` (CharField) | Yes | Cascade root |
| `mau` | `select` | Yes | `""` | `product.colors.all()` | Must belong to `ma_hang` | `mau` (CharField) | Yes | Cascade child |
| `nguoi_lay_choice`| `select` | Yes | `""` | `Kỹ thuật`, `KCS`, `Lãnh đạo`, `Khác` | Must choose one | N/A (Transformed) | Yes | Dropdown selector |
| `nguoi_lay_khac`| `text` | Cond. | `""` | User text input | Required if choice == `Khác` | `nguoi_lay` (CharField) | Yes | Toggled by JS |
| `so_luong_lay` | `number` | Yes | 0 | User input | Integer $\ge 1$ | `so_luong_lay` (PositiveIntegerField) | Yes | Sample count |

### 7.7. DefectReceiveLog & SampleReceiveLog (Nhận Lại Hàng - Inline Action)
| Field Name | HTML / Input Type | Required | Default | Validation Rule | Model Field |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `so_luong_nhan_lai`| `number` | Yes | 0 | Integer $> 0$, capped at `so_luong_treo` | `so_luong` (PositiveIntegerField) |
| `ngay_nhan` | `date` | Yes | Today | Valid date | `ngay_nhan` (DateField) |
| `ghi_chu` | `text` | No | `""` | Free text string (max 255 chars) | `ghi_chu` (CharField) |

---

## 8. Validation Rules

### 8.1. Field-Level Constraints
1. **Dates (`ngay_lam_viec`, `ngay_tra`, `ngay_lay`, `ngay_nhan`)**:
   - Must be valid ISO dates (`YYYY-MM-DD`). Default: `datetime.date.today`.
2. **Workshops and Teams (`xuong`, `to`)**:
   - Required in `ProcessForm`, `KcsForm`, `DefectReturnForm`.
   - Must be non-zero positive integers (`min_value=1`). If 0 or omitted, form raises: *"Vui lòng nhập số xưởng khác 0."*
3. **Quantities**:
   - Production / Output stages (`cat_*`, production stages, KCS metrics, finishing stages): `min_value=0`. Blanks default to 0.
   - Return / Sample quantities (`so_luong_tra`, `so_luong_lay`): `min_value=1`. Error if 0: *"Vui lòng nhập số lượng khác 0."*
   - Negative numbers are forbidden both at Django Form level and model level (`PositiveIntegerField`).
4. **Conditional Name for Sample Taker**:
   - In `SampleTakeForm`, if `nguoi_lay_choice == 'Khác'`, `nguoi_lay_khac` must not be blank. If blank, raises: *"Vui lòng nhập tên người lấy."* Otherwise, `nguoi_lay` stores the chosen string.

### 8.2. Product-Color Relationship Constraints (Cascading Validation)
- `forms.clean()` evaluates:
  ```python
  if ma_hang and ma_hang not in self.config:
      self.add_error("ma_hang", "Mã hàng không hợp lệ.")
  if ma_hang and mau:
      colors = self.config[ma_hang]["colors"]
      if mau not in colors:
          self.add_error("mau", f"Màu '{mau}' không thuộc mã hàng '{ma_hang}'.")
  ```
- **Backend/API Discrepancy (GAP-4D-03)**: Currently, this cascading validation exists in Django `forms.py`, but DRF serializers (`CutReportSerializer`, `ProcessReportSerializer`, etc.) only perform standard ModelSerializer validation and do NOT check whether `mau` is a child of `ma_hang` in `ProductColor`. This must be hardened in Phase 4D-1 before deploying React forms.

### 8.3. Exception Ceiling Constraints
- In `defect_receive_back_view` and `sample_receive_back_view`:
  ```python
  so_treo = report.so_luong_tra - report.so_luong_nhan_lai
  if nhan_lai > so_treo:
      nhan_lai = so_treo  # Capped automatically
  ```
- Existing DRF ViewSets (`DefectReturnReportViewSet.receive`, `SampleTakeReportViewSet.receive`) return HTTP 400 if `quantity > report.so_luong_treo`.

---

## 9. Business Logic Mapping

### 9.1. Create Flow
```text
Client Form POST
   │
   ├─► Authentication Check: @login_required & session auth
   ├─► Authorization Check: user.role in [Role, 'PREMIUM', 'QUAN_LY']
   ├─► Validation: form.is_valid() (checks ma_hang, mau, positive integers)
   ├─► Model Instantiation: Model.objects.create(...)
   │       ├─► nguoi_nhap = current_user (Server-assigned, never trusted from client)
   │       ├─► size = "N/A" (Hardcoded default for tracking consistency)
   │       └─► created_at, updated_at (auto_now_add, auto_now)
   └─► Response: success flag set, form cleared, success card with link to list
```

### 9.2. Cumulative Calculation Logic (`Working/services.py`)
Cumulative quantities are calculated dynamically on read, ordered by `(created_at, id)`:
- **Cut**: Grouped by `(ma_hang, mau)`. Running sum of `cat_chinh`, `cat_lot`, `cat_mex`, `cat_bong`.
- **Sewing (Production)**: Grouped by `(ma_hang, mau, xuong, to)`. Running sum of 7 stages.
- **KCS**: Grouped by `(ma_hang, mau)`. Running sum of `qua_tay`, `dat`, `loi`, `tong_dat`.
- **Finishing**: Grouped by `(ma_hang, mau)`. Running sum of `the_bai`, `gap_hang`, `treo_dong_thung`.
- **Finishing Comparison**: Joins total `nhap_hoan_thien` from `ProcessReport` to compare finishing output against sewing input.

---

## 10. Ownership / `nguoi_nhap` Analysis

The `nguoi_nhap` field is a core security and auditing pillar:

1. **Foreign Key Integrity**: `nguoi_nhap = models.ForeignKey(AppUser, on_delete=models.PROTECT)`. Users cannot be deleted from the database if operational reports reference them.
2. **Assignment Mechanism**:
   - In legacy views: `report.nguoi_nhap = current_user` (retrieved via `get_current_user(request)` from session).
   - In DRF API: `serializer.save(nguoi_nhap=self.request.user)` in `perform_create()`.
   - The client never submits `nguoi_nhap` in form body or JSON.
3. **Data Access Scoping (List)**:
   - In legacy views:
     - Workers (`BASIC`, `NHA_CAT`, `KCS`, `HOAN_THIEN`): Can ONLY see records where `nguoi_nhap=current_user`.
     - Admins/Managers (`PREMIUM`, `QUAN_LY`): Can see all records across the company.
   - In existing DRF API (GAP-4D-02): `BaseTrackingViewSet.get_queryset()` does NOT currently filter by `nguoi_nhap` for workers, allowing any authenticated user to view other workers' entries. This will be fixed in Phase 4D-1.
4. **Data Modification Scoping (Edit / Delete)**:
   - In legacy views: `if report.nguoi_nhap_id != current_user.id and current_user.role not in ["PREMIUM", "QUAN_LY"]: raise PermissionDenied()`.
   - In DRF API: `IsOwnerOrAdmin` permission class strictly enforces this object-level check.

---

## 11. Authorization Matrix

The table below reflects actual authorization rules enforced in the codebase:

| Endpoint / Workflow | PREMIUM | QUAN_LY | KE_TOAN | BASIC | NHA_CAT | KCS | HOAN_THIEN | KHO |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Sewing (`BASIC`) Entry / View** | Allowed | Allowed | Denied | Allowed | Denied | Denied | Denied | Denied |
| **Sewing Edit / Delete Own** | Allowed | Allowed | Denied | Allowed | Denied | Denied | Denied | Denied |
| **Sewing Edit / Delete Others** | Allowed | Allowed | Denied | Denied | Denied | Denied | Denied | Denied |
| **Cutting (`NHA_CAT`) Entry / View** | Allowed | Allowed | Denied | Denied | Allowed | Denied | Denied | Denied |
| **Cutting Edit / Delete Own** | Allowed | Allowed | Denied | Denied | Allowed | Denied | Denied | Denied |
| **Cutting Edit / Delete Others** | Allowed | Allowed | Denied | Denied | Denied | Denied | Denied | Denied |
| **KCS (`KCS`) Entry / View** | Allowed | Allowed | Denied | Denied | Denied | Allowed | Denied | Denied |
| **KCS Edit / Delete Own** | Allowed | Allowed | Denied | Denied | Denied | Allowed | Denied | Denied |
| **KCS Edit / Delete Others** | Allowed | Allowed | Denied | Denied | Denied | Denied | Denied | Denied |
| **Finishing (`HOAN_THIEN`) Entry / View** | Allowed | Allowed | Denied | Denied | Denied | Denied | Allowed | Denied |
| **Finishing Edit / Delete Own** | Allowed | Allowed | Denied | Denied | Denied | Denied | Allowed | Denied |
| **Finishing Edit / Delete Others** | Allowed | Allowed | Denied | Denied | Denied | Denied | Denied | Denied |
| **Exceptions View / List** | Allowed | Allowed | Denied | Denied | Denied | Denied | Allowed | Denied |
| **Exceptions Create Ticket** | Denied* | Denied* | Denied | Denied | Denied | Denied | Allowed | Denied |
| **Exceptions Receive Back Action** | Allowed | Allowed | Denied | Denied | Denied | Denied | Allowed | Denied |
| **Warehouse (`KHO`) Receipt / Issue** | Allowed | Allowed | Allowed | Denied | Denied | Denied | Denied | Allowed |
| **Production Dashboards (All stages)** | Allowed | Allowed | Allowed | Denied | Denied | Denied | Denied | Denied |

> *\*Notice*: In `finishing_ngoai_le_view` (line 2244), ticket creation strictly enforces: `if user.role != "HOAN_THIEN": raise PermissionDenied("Chỉ vai trò Hoàn thiện mới có quyền tạo phiếu mới.")`. Even admins cannot create defect/sample tickets; they can only view and receive them back.

---

## 12. CRUD Matrix

| Workflow | Operation | Legacy UI | Legacy Backend | Existing REST API | React Frontend | Ownership Rule |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **Tổ Cắt (`NHA_CAT`)** | CREATE | `cut_web.html` | `cut_web_view` | `POST /api/v1/working/reports/cut/` | Not yet | Assigned to `request.user` |
| | READ (List) | `cut_list.html` | `cut_list_view` | `GET /api/v1/working/reports/cut/` | Not yet | Own records (All for Admin) |
| | UPDATE | `cut_edit.html` | `cut_edit_view` | `PUT/PATCH .../cut/<id>/` | Not yet | Owner or Admin/Manager |
| | DELETE | Button in list | `cut_delete_report_view` | `DELETE .../cut/<id>/` | Not yet | Owner or Admin/Manager |
| **Sản Xuất (`BASIC`)** | CREATE | `web.html` | `web_view` | `POST /api/v1/working/reports/process/`| Not yet | Assigned to `request.user` |
| | READ (List) | `list.html` | `list_view` | `GET /api/v1/working/reports/process/` | Not yet | Own records (All for Admin) |
| | UPDATE | `edit.html` | `edit_view` | `PUT/PATCH .../process/<id>/` | Not yet | Owner or Admin/Manager |
| | DELETE | Button in list | `delete_report_view` | `DELETE .../process/<id>/` | Not yet | Owner or Admin/Manager |
| **KCS (`KCS`)** | CREATE | `kcs_web.html` | `kcs_web_view` | `POST /api/v1/working/reports/kcs/` | Not yet | Assigned to `request.user` |
| | READ (List) | `kcs_list.html` | `kcs_list_view` | `GET /api/v1/working/reports/kcs/` | Not yet | Own records (All for Admin) |
| | UPDATE | `kcs_edit.html` | `kcs_edit_view` | `PUT/PATCH .../kcs/<id>/` | Not yet | Owner or Admin/Manager |
| | DELETE | Button in list | `kcs_delete_report_view` | `DELETE .../kcs/<id>/` | Not yet | Owner or Admin/Manager |
| **Hoàn Thiện (`HOAN_THIEN`)** | CREATE | `finishing_web.html`| `finishing_web_view`| `POST /api/v1/working/reports/finishing/` | Not yet | Assigned to `request.user` |
| | READ (List) | `finishing_list.html`| `finishing_list_view`| `GET /api/v1/working/reports/finishing/`| Not yet | Own records (All for Admin) |
| | UPDATE | `finishing_edit.html`| `finishing_edit_view`| `PUT/PATCH .../finishing/<id>/` | Not yet | Owner or Admin/Manager |
| | DELETE | Button in list | `finishing_delete_report_view` | `DELETE .../finishing/<id>/` | Not yet | Owner or Admin/Manager |
| **Ngoại Lệ: Trả Lỗi** | CREATE | `hoan_thien_ngoai_le.html` | `finishing_ngoai_le_view` | `POST /api/v1/working/exceptions/defects/` | Not yet | Only `HOAN_THIEN` |
| | RECEIVE BACK | Modal action | `defect_receive_back_view` | `POST .../defects/<id>/receive/` | Not yet | `HOAN_THIEN`, `PREMIUM`, `QUAN_LY` |
| **Ngoại Lệ: Lấy Mẫu** | CREATE | `hoan_thien_ngoai_le.html` | `finishing_ngoai_le_view` | `POST /api/v1/working/exceptions/samples/` | Not yet | Only `HOAN_THIEN` |
| | RECEIVE BACK | Modal action | `sample_receive_back_view` | `POST .../samples/<id>/receive/` | Not yet | `HOAN_THIEN`, `PREMIUM`, `QUAN_LY` |

---

## 13. Legacy JavaScript Analysis

| Script File | Category | Description & Behavior | Migration Strategy for React |
| :--- | :--- | :--- | :--- |
| `cascade_select.js` | UI / State Management | Reads JSON from `<script id="config-data">`. When `ma_hang` changes, populates `mau`. When `mau` changes, populates `co`. | **Migrate to React state**: Managed declaratively in a shared hook `useProductCascade()`. Fetches product config once from `/api/v1/working/config/products/`. |
| `numeric_input.js` | UI / Formatting | On `focus` or `touchstart`, clears `'0'` so workers can type numbers directly without backspacing. On `blur`, if blank, restores `'0'`. | **Migrate to React custom input**: `<NumericInput value={val} onChange={...} />` reproducing the exact focus/blur behavior for fast mobile typing. |
| `excel_filter.js` | UI / Table Filtering | Client-side dropdown filtering for data tables. | Replace with React table filtering components or query param state. |
| Inline script in `hoan_thien_ngoai_le.html` | UI / Conditional Visibility | Shows/hides `nguoi_lay_khac` when `nguoi_lay_choice == 'Khác'`. Controls tabs (`active_tab`) and receive-back modals. | Replace with React component state (`showOtherInput`, `activeTab`, `<ReceiveModal />`). |

---

## 14. Legacy Template Analysis

All worker data-entry templates share a unified visual design system (`premium.css`):
- **Container Structure**: `.app-layout` $\rightarrow$ `.app-main` $\rightarrow$ `.app-header` $\rightarrow$ `.app-content` $\rightarrow$ `.entry-card`.
- **Form Layout**: Divided into numbered sections using `.entry-section-header` (e.g., `1. Thông tin chung`, `2. Mã hàng & Màu sắc`, `3. Sản lượng`).
- **Responsive Grid**:
  - Desktop: Multi-column grids (`.entry-grid.grid-cols-4`, `.entry-grid.grid-cols-3`, `.entry-grid.grid-cols-2`).
  - Mobile (`max-width: 640px`): Collapses to single column (`1fr`) for date and dropdown inputs; small numeric inputs can remain 2 columns (`repeat(2, 1fr)`).
- **Buttons**:
  - Primary Submit: `.btn-entry-submit` (Vibrant gradient with checkmark icon).
  - Secondary List: `.btn-entry-list` (Outlined button with list icon).
- **Feedback State**:
  - Success banner: `.entry-success-card` displayed upon successful submission, with direct button to view submitted records.
  - Error messages: Rendered inline directly beneath the offending input in red.
- **Form Edits**: Preserves original context with `?next={{ request.path }}` parameter.

---

## 15. Existing REST API Inventory

The existing DRF implementation in `Working/api/` already provides endpoints for all worker resources:

```text
Router Endpoints:
/api/v1/working/config/products/       (ProductViewSet - CRUD, read by all users)
/api/v1/working/config/colors/         (ProductColorViewSet - CRUD, read by all users)
/api/v1/working/config/sizes/          (ProductSizeViewSet - CRUD, read by all users)
/api/v1/working/reports/cut/           (CutReportViewSet - ModelViewSet)
/api/v1/working/reports/process/       (ProcessReportViewSet - ModelViewSet)
/api/v1/working/reports/kcs/           (KcsReportViewSet - ModelViewSet)
/api/v1/working/reports/finishing/     (FinishingReportViewSet - ModelViewSet)
/api/v1/working/exceptions/defects/    (DefectReturnReportViewSet + @action receive)
/api/v1/working/exceptions/samples/    (SampleTakeReportViewSet + @action receive)
```

---

## 16. API Gap Analysis

| Gap ID | Problem Summary | Evidence from Code | Impact | Recommended Solution | Phase |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **GAP-4D-01** | `create_permission_class` is too restrictive | `IsCutWorker`, `IsBasicWorker`, etc., strictly check `user.role == '...'` without checking `PREMIUM` or `QUAN_LY`. | Admins and managers cannot enter reports on behalf of workers via API, though legacy views allow it. | Update worker permission classes to allow `PREMIUM` and `QUAN_LY` on `create`. | Phase 4D-1 |
| **GAP-4D-02** | Worker list query is not scoped by user | `BaseTrackingViewSet.get_queryset()` returns all records for any authenticated user. | Worker sees records submitted by all other workers; breaks data confidentiality. | In `get_queryset()`, filter `qs.filter(nguoi_nhap=self.request.user)` unless user is `PREMIUM` or `QUAN_LY`. | Phase 4D-1 |
| **GAP-4D-03** | Missing Product/Color cascading validation | Serializers (`CutReportSerializer`, etc.) accept any string for `ma_hang` and `mau`. | Invalid or mismatching product-color records could be saved to DB via API. | Implement `validate()` in serializers checking `ProductColor.objects.filter(product__name=..., name=...).exists()`. | Phase 4D-1 |
| **GAP-4D-04** | Exception ViewSets lack status filtering | `DefectReturnReportViewSet` returns all records without `show_all` filtering for pending (`so_luong_treo > 0`). | React UI would have to filter large datasets on client side. | Add query filter `is_pending=true` (`so_luong_tra__gt=F('so_luong_nhan_lai')`). | Phase 4D-1 |
| **GAP-4D-05** | No unified cascade options endpoint | Products and Colors require separate GET requests to resolve cascading tree. | Multiple network round-trips needed on form load. | Add `/api/v1/working/config/cascade/` endpoint returning nested `{ [product]: [colors] }`. | Phase 4D-1 |
| **GAP-4D-06** | Lack of explicit numeric clamping in serializers | Serializers allow negative numbers if model field is not strictly PositiveIntegerField or during updates. | Risk of inconsistent quantities. | Enforce `min_value=0` on all numeric serializer fields. | Phase 4D-1 |

---

## 17. Data Integrity Risks

1. **Unvalidated Product/Color Strings**: If a client sends a valid `ma_hang` but a color belonging to another product, the legacy form blocks it via `clean()`, but the current DRF serializer does not. This is classified as a **HIGH** risk and must be resolved in Phase 4D-1.
2. **Orphaned User Records**: Prevented by Django model definition (`on_delete=models.PROTECT` on `nguoi_nhap`). Users with existing reports cannot be deleted.
3. **Negative Numbers**: Prevented by `PositiveIntegerField` at the database level and `min_value=0` at the form level.
4. **Exception Over-receiving**: Receiving more than `so_luong_treo` is rejected by the DRF `@action receive` with HTTP 400.

---

## 18. Duplicate / Concurrency Risks

1. **Double Click Submissions**:
   - In the legacy Django template, double clicking "Lưu Dữ Liệu" sends two consecutive POST requests, creating two identical rows in the database (there is no unique database constraint on date + product + color + workshop + team).
   - **Migration Requirement**: In React, form submission buttons must be disabled (`isSubmitting=true`) with visual loading indicators to prevent duplicate clicks.
2. **Concurrent Exception Receiving**:
   - Two finishing workers receiving back goods for the same ticket simultaneously could cause a race condition on `so_luong_nhan_lai`.
   - **Recommendation**: In Phase 4D-1, wrap the `@action receive` method inside `transaction.atomic()` with `select_for_update()`.

---

## 19. Error Handling Analysis

### Legacy System Behavior:
- **Validation Errors**: Renders form with `.errors` in red text below fields. Input data is preserved via `request.POST`.
- **Permission Errors**: Raises Django `PermissionDenied`, rendering a 403 error page.
- **Not Found**: `get_object_or_404` renders standard 404 page.

### Target React + API Behavior:
- **Validation Errors**: API returns HTTP 400 with `{ "field_name": ["Lỗi..."] }`. React displays inline errors matching legacy layout.
- **Permission Errors**: API returns HTTP 403 with `{ "detail": "Bạn không có quyền..." }`. React displays an alert notification.
- **Session Expiration**: API returns HTTP 401. React automatically redirects to `/login` with `?next=` preserved.
- **Network / Server Errors**: React displays a non-blocking toast or banner with retry capability.

---

## 20. UX Parity Requirements

To ensure a seamless transition for factory workers with minimal re-training, the React implementation must preserve:
1. **Visual Consistency**: Exact same colors, font hierarchy, card containers, section headers (`1. Thông tin chung`, `2. Mã hàng`, `3. Sản lượng`), and input styles from `premium.css`.
2. **Numeric Input Behavior**: When tapping into a number input containing `0`, the value automatically clears for immediate typing (replicating `numeric_input.js`).
3. **Cascading Dropdowns**: Selecting `ma_hang` immediately filters the available options in `mau`.
4. **Mobile Responsiveness**: Single-column layout on mobile devices (`max-width: 640px`) to prevent overlapping date pickers and dropdowns.
5. **Success Workflow**: Display green success confirmation with a prominent button to navigate to "Xem Danh Sách Đã Nhập", while keeping the form ready for the next entry.
6. **Context-Preserving Edits**: Respect `?next=` parameter when editing records from dashboard or history list.

---

## 21. Workflow Complexity Assessment

| Workflow | Role | Complexity | Rationale |
| :--- | :--- | :---: | :--- |
| **Tổ Cắt** | `NHA_CAT` | **LOW** | 7 fields, single section, simple product-color cascade, straightforward list/edit/delete. |
| **Sản Xuất (Chuyền May)** | `BASIC` | **MEDIUM** | 14 fields, 7 sequential production stages, workshop & team fields, cumulative calculations across `(ma_hang, mau, xuong, to)`. |
| **KCS** | `KCS` | **MEDIUM** | 9 fields, quality control math (`qua_tay = dat + loi`), manager filtering by worker in list view. |
| **Hoàn Thiện Chuẩn** | `HOAN_THIEN` | **LOW-MEDIUM**| 6 fields, 3 finishing stages, comparison with sewing delivery totals. |
| **Hoàn Thiện Ngoại Lệ**| `HOAN_THIEN` | **HIGH** | Multi-tab workflow, dual creation forms, pending debt calculation (`so_luong_treo`), modal-based receipt logs, strict role lock for ticket creation. |
| **Quản Lý Kho** | `KHO` | **HIGH** | Separate domain (`Inventory`), stock balances, receipts, quick issue, search/filtering. Decoupled into its own dedicated phase. |

---

## 22. Recommended Phase 4D Roadmap

Based on the dependency analysis and complexity ratings, the following safe, incremental migration roadmap is proposed:

```text
Phase 4D-0: Worker Data Entry Migration Assessment (THIS PHASE - COMPLETED)
     │
     ▼
Phase 4D-1: Worker REST API Hardening & Foundation
     │      (Fix GAP-4D-01, GAP-4D-02, GAP-4D-03, GAP-4D-04, add cascade endpoint, atomic locks)
     ▼
Phase 4D-2: Cut Worker Data Entry React Migration (`NHA_CAT`)
     │      (Scaffold React worker form foundation, test with LOW complexity workflow)
     ▼
Phase 4D-3: Sewing/Process Worker Data Entry React Migration (`BASIC`)
     │      (Implement 14-field multi-stage sewing entry form, history, edit, delete)
     ▼
Phase 4D-4: KCS Worker Data Entry React Migration (`KCS`)
     │      (Implement quality control entry form, inspection history, management filters)
     ▼
Phase 4D-5: Finishing & Exceptions Data Entry React Migration (`HOAN_THIEN`)
     │      (Implement standard finishing entry + defect return & sample take tabs & modals)
     ▼
Phase 4D-6: Inventory Worker Data Entry React Migration (`KHO`)
     │      (Material receipts & quick issue React forms under Inventory domain)
     ▼
Phase 4D-7: End-to-End Worker Verification, Performance Audit & Production Hardening
```

---

## 23. Future Phase Gates

### Phase 4D-1: Worker REST API Hardening & Foundation
- **Entry Criteria**: Phase 4D-0 approved; clean test baseline.
- **Scope**:
  - Update `Working/api/permissions.py` (`IsCutWorker`, `IsBasicWorker`, etc.) to permit `PREMIUM` and `QUAN_LY`.
  - Update `BaseTrackingViewSet.get_queryset()` to filter by `nguoi_nhap=self.request.user` for worker roles.
  - Implement product-color cascade validation in all report serializers.
  - Add `/api/v1/working/config/cascade/` endpoint for fast client loading.
  - Add `transaction.atomic()` with `select_for_update()` to exception receive actions.
- **Verification Criteria**: Unit tests in `Working/api/tests/` covering permissions, scoping, and validation.
- **Exit Criteria**: All tests pass; zero regression on existing dashboard APIs.
- **Rollback Strategy**: Git commit revert; legacy views remain completely unaffected.

### Phase 4D-2: Cut Worker React Migration (`NHA_CAT`)
- **Entry Criteria**: Phase 4D-1 PASS; `/api/v1/working/reports/cut/` fully verified.
- **Scope**:
  - Implement `<CutEntryPage />`, `<CutListPage />`, `<CutEditModal />` in React.
  - Implement reusable `<NumericInput />` and `useProductCascade()` hooks.
  - Add route `/working/cut` to React router.
- **Verification Criteria**: Browser test verifying cutting report creation, list view, edit, and delete.
- **Exit Criteria**: Workers can enter cutting reports via React with identical data stored in MySQL.
- **Rollback Strategy**: Workers can immediately use legacy `/cut/` URL.

### Phase 4D-3: Sewing Worker React Migration (`BASIC`)
- **Entry Criteria**: Phase 4D-2 PASS; reusable hooks validated in production.
- **Scope**: Implement `<ProcessEntryPage />`, `<ProcessListPage />`, `<ProcessEditModal />`.
- **Verification Criteria**: Verification of all 7 sewing stages, workshop/team validation, and cumulative numbers.
- **Exit Criteria**: Sewing workers enter data through React; legacy `/` route remains intact.

### Phase 4D-4: KCS Worker React Migration (`KCS`)
- **Entry Criteria**: Phase 4D-3 PASS.
- **Scope**: Implement `<KcsEntryPage />`, `<KcsListPage />` with supervisor filtering.
- **Verification Criteria**: Verify quality control inputs, inspector filtering, and cumulative passed totals.
- **Exit Criteria**: KCS workers operational on React.

### Phase 4D-5: Finishing & Exceptions React Migration (`HOAN_THIEN`)
- **Entry Criteria**: Phase 4D-4 PASS.
- **Scope**: Implement `<FinishingEntryPage />`, `<FinishingExceptionsPage />` with Return and Sample tabs, and receive-back modals.
- **Verification Criteria**: Full cycle test: ticket creation $\rightarrow$ debt calculation $\rightarrow$ receive back $\rightarrow$ resolution.
- **Exit Criteria**: Finishing workers fully migrated.

### Phase 4D-6: Inventory Worker React Migration (`KHO`)
- **Entry Criteria**: Phase 4D-5 PASS.
- **Scope**: Migrate `receipt_web_view` and `quick_issue_view` to React under `/inventory/receipt` and `/inventory/issue`.
- **Verification Criteria**: Stock balance updates verified against `MaterialReceipt` and `MaterialIssue`.

### Phase 4D-7: End-to-End Verification & Hardening
- **Entry Criteria**: Phases 4D-1 through 4D-6 PASS.
- **Scope**: Automated end-to-end browser tests across all 5 roles; mobile responsiveness audit; performance profiling.
- **Exit Criteria**: Zero regressions, 100% test pass rate, formal sign-off.

---

## 24. Test Baseline

The current baseline health was executed and verified prior to completing this assessment:

```text
Command 1: python manage.py check
Output: System check identified no issues (0 silenced).

Command 2: python manage.py makemigrations --check
Output: No changes detected

Command 3: python manage.py test Working.api.tests
Output:
Ran 13 tests in 0.492s
OK

Command 4: python manage.py test Working.tests
Output:
Ran 19 tests in 1.410s
OK

Command 5: npm run build (in frontend/)
Output:
✓ 72 modules transformed.
dist/index.html                   0.76 kB │ gzip:  0.46 kB
dist/assets/index-DD3kV3mc.css   40.19 kB │ gzip:  7.87 kB
dist/assets/index-Bv2iVGlE.js   254.77 kB │ gzip: 74.27 kB
✓ built in 890ms
```

---

## 25. Files Inspected

### Backend & API:
- `Working/models.py`
- `Working/forms.py`
- `Working/views.py`
- `Working/urls.py`
- `Working/services.py`
- `Working/auth_utils.py`
- `Working/api/urls.py`
- `Working/api/views.py`
- `Working/api/serializers.py`
- `Working/api/permissions.py`
- `Working/api/tests/test_api_endpoints.py`
- `Inventory/models.py`
- `Inventory/forms.py`
- `Inventory/views.py`
- `Inventory/urls.py`
- `Inventory/services.py`

### Templates & Static:
- `Working/templates/web.html`
- `Working/templates/cut_web.html`
- `Working/templates/kcs_web.html`
- `Working/templates/finishing_web.html`
- `Working/templates/hoan_thien_ngoai_le.html`
- `Working/templates/list.html`
- `Working/templates/cut_list.html`
- `Working/templates/kcs_list.html`
- `Working/templates/finishing_list.html`
- `Working/templates/edit.html`
- `Working/templates/cut_edit.html`
- `Working/templates/kcs_edit.html`
- `Working/templates/finishing_edit.html`
- `Working/static/working/css/premium.css`
- `Working/static/working/js/cascade_select.js`
- `Working/static/working/js/numeric_input.js`
- `Working/static/working/js/excel_filter.js`

### Frontend React:
- `frontend/src/App.jsx`
- `frontend/src/routes/AppRoutes.jsx`
- `frontend/src/pages/WorkingPlaceholder.jsx`
- `frontend/src/pages/ProductionDashboardPage.jsx`
- `frontend/src/pages/InventoryDashboardPage.jsx`
- `frontend/src/hooks/useRoles.js`
- `frontend/src/hooks/useAuth.js`

---

## 26. Files Modified

```text
Production code modified: 0
Database migrations created: 0
New documentation created: 1 (docs/phase4d_0_worker_data_entry_migration_assessment.md)
```

---

## 27. Findings

### CONFIRMED:
- All worker roles (`BASIC`, `NHA_CAT`, `KCS`, `HOAN_THIEN`, `KHO`) and administrative roles (`QUAN_LY`, `PREMIUM`, `KE_TOAN`) are strictly defined in `AppUser.ROLE_CHOICES`.
- All legacy data-entry forms utilize cascading `ma_hang` $\rightarrow$ `mau` dependencies.
- Core DRF ModelViewSets for all production entities already exist in `Working/api/views.py`.
- Ownership attribution (`nguoi_nhap`) is protected by foreign key constraints and server-side assignment.
- Existing automated test suites (13 API tests + 19 backend tests) pass cleanly.

### GAP:
- **GAP-4D-01**: Worker permission classes currently disallow `PREMIUM` and `QUAN_LY` on `create`.
- **GAP-4D-02**: DRF ViewSet querysets do not restrict `list` results to `nguoi_nhap=current_user` for workers.
- **GAP-4D-03**: DRF serializers lack product-color parent-child validation.
- **GAP-4D-04**: Exception APIs lack server-side status filtering for pending records.
- **GAP-4D-05**: No unified single-call endpoint for cascading product-color options.

### RISK:
- **Duplicate Submissions**: Fast consecutive clicks create duplicate rows in legacy templates; React forms must disable buttons upon submission.
- **Concurrency on Exception Receive**: Multiple workers receiving the same defect ticket could cause race conditions; requires `select_for_update()` in Phase 4D-1.

### UNKNOWN:
- None. All worker models, views, forms, and validation rules have been inspected and confirmed against actual code.

---

## 28. Final Verdict

**READY**

All operational worker workflows, authorization rules, ownership mechanics, and data integrity safeguards have been identified and analyzed. The gaps in the existing REST API have been mapped to specific remediation tasks in Phase 4D-1. The system is ready to proceed to **Phase 4D-1: Worker REST API Hardening & Foundation**.
