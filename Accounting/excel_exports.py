import openpyxl
from django.db.models import Sum
from django.http import HttpResponse
from django.utils import timezone
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from Accounting.models import ExportReport, PaymentReport
from Working.excel_exports import XLSX_CONTENT_TYPE, _safe_row
from Working.models import ProductColor


def _local_dt_str(dt):
    if not dt:
        return ""
    local_dt = timezone.localtime(dt) if timezone.is_aware(dt) else dt
    return local_dt.strftime("%d/%m/%Y %H:%M")


def build_accounting_dashboard_workbook():
    wb = openpyxl.Workbook()

    # Sheet 1: Tổng hợp Theo Dõi Xuất Hàng & Doanh Thu
    ws1 = wb.active
    ws1.title = "Theo Dõi Doanh Thu & Xuất Hàng"
    ws1.append([
        "STT", "Mã hàng", "Màu sắc", "Tổng đơn hàng (Cái)",
        "Đơn giá (VNĐ)", "Tổng giá trị ĐH (VNĐ)",
        "Đã xuất (Cái)", "Tiền đã xuất (VNĐ)",
        "Còn lại (Cái)", "Tiền còn lại (VNĐ)",
        "Tiền đã thanh toán (VNĐ)", "Tiền chưa thanh toán (VNĐ)",
        "Tiến độ xuất (%)",
    ])

    colors_qs = ProductColor.objects.select_related("product", "price").all().order_by("product__name", "name")
    export_agg = (
        ExportReport.objects
        .values("ma_hang", "mau")
        .annotate(
            tong_da_xuat=Sum("so_luong_xuat"),
            tong_tien_xuat=Sum("thanh_tien"),
        )
    )
    export_map = {
        (item["ma_hang"], item["mau"]): {
            "da_xuat": item["tong_da_xuat"] or 0,
            "tien_xuat": item["tong_tien_xuat"] or 0,
        }
        for item in export_agg
    }

    payment_agg = (
        PaymentReport.objects
        .values("product_color_id")
        .annotate(tong_da_thanh_toan=Sum("so_tien"))
    )
    payment_map = {item["product_color_id"]: (item["tong_da_thanh_toan"] or 0) for item in payment_agg}

    for idx, pc in enumerate(colors_qs, 1):
        ma = pc.product.name
        mau = pc.name
        tong_sl = pc.quantity
        don_gia = pc.price.don_gia if hasattr(pc, "price") else 0
        tong_tien = tong_sl * don_gia

        exp_data = export_map.get((ma, mau), {"da_xuat": 0, "tien_xuat": 0})
        da_xuat = exp_data["da_xuat"]
        tien_da_xuat = exp_data["tien_xuat"]
        con_lai = max(0, tong_sl - da_xuat)
        tien_con_lai = con_lai * don_gia
        ty_le = round((da_xuat / tong_sl * 100), 1) if tong_sl > 0 else 0

        tien_da_thanh_toan = payment_map.get(pc.id, 0)
        tien_chua_thanh_toan = max(0, tien_da_xuat - tien_da_thanh_toan)

        ws1.append(_safe_row([
            idx, ma, mau, tong_sl, don_gia, tong_tien, da_xuat, tien_da_xuat, con_lai, tien_con_lai,
            tien_da_thanh_toan, tien_chua_thanh_toan, f"{ty_le}%",
        ]))

    # Sheet 2: Danh Sách Các Đợt Xuất Hàng Chi Tiết
    ws2 = wb.create_sheet(title="Lịch Sử Xuất Hàng Chi Tiết")
    ws2.append([
        "STT", "Ngày xuất", "Mã hàng", "Màu sắc", "Số lượng xuất",
        "Đơn giá (VNĐ)", "Thành tiền (VNĐ)", "Người nhập", "Ghi chú", "Thời gian nhập",
    ])

    exports = ExportReport.objects.select_related("nguoi_nhap").all().order_by("-ngay_xuat", "-created_at")
    for idx, r in enumerate(exports, 1):
        ws2.append(_safe_row([
            idx,
            r.ngay_xuat.strftime("%d/%m/%Y"),
            r.ma_hang,
            r.mau,
            r.so_luong_xuat,
            r.don_gia,
            r.thanh_tien,
            r.nguoi_nhap.name if r.nguoi_nhap else "",
            r.ghi_chu,
            _local_dt_str(r.created_at),
        ]))

    # Sheet 3: Danh Sách Các Đợt Thanh Toán Chi Tiết
    ws3 = wb.create_sheet(title="Lịch Sử Thanh Toán Chi Tiết")
    ws3.append([
        "STT", "Ngày thanh toán", "Mã hàng", "Màu sắc", "Số tiền thanh toán (VNĐ)",
        "Người ghi nhận", "Ghi chú / Chứng từ", "Thời gian ghi nhận",
    ])

    payments = PaymentReport.objects.select_related("product_color__product", "nguoi_nhap").all().order_by("-ngay_thanh_toan", "-created_at")
    for idx, p in enumerate(payments, 1):
        ws3.append(_safe_row([
            idx,
            p.ngay_thanh_toan.strftime("%d/%m/%Y"),
            p.product_color.product.name,
            p.product_color.name,
            p.so_tien,
            p.nguoi_nhap.name or p.nguoi_nhap.account if p.nguoi_nhap else "",
            p.ghi_chu,
            _local_dt_str(p.created_at),
        ]))

    header_fill = PatternFill(start_color="1E3A8A", end_color="1E3A8A", fill_type="solid")
    header_font = Font(name="Arial", size=11, bold=True, color="FFFFFF")
    thin_border = Border(
        left=Side(style="thin", color="CBD5E1"),
        right=Side(style="thin", color="CBD5E1"),
        top=Side(style="thin", color="CBD5E1"),
        bottom=Side(style="thin", color="CBD5E1"),
    )

    for ws in [ws1, ws2, ws3]:
        for cell in ws[1]:
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        ws.row_dimensions[1].height = 28

        for row in ws.iter_rows(min_row=2):
            for cell in row:
                cell.border = thin_border
                cell.font = Font(name="Arial", size=10)
                if isinstance(cell.value, (int, float)):
                    cell.number_format = "#,##0"

        for col in ws.columns:
            max_len = max((len(str(cell.value or "")) for cell in col), default=0)
            col_letter = get_column_letter(col[0].column)
            ws.column_dimensions[col_letter].width = max(max_len + 4, 12)

    return wb


def accounting_workbook_to_response(wb, filename="BaoCaoKeToan_XuatHang.xlsx"):
    response = HttpResponse(content_type=XLSX_CONTENT_TYPE)
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    wb.save(response)
    return response
