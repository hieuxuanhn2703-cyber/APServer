import openpyxl
from django.db.models import Sum
from django.http import HttpResponse
from django.utils import timezone
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from Working.models import (
    CutReport,
    FinishingReport,
    KcsReport,
    ProcessReport,
    ProductColor,
)
from Working.services import (
    calculate_cumulative_totals_cut,
    calculate_cumulative_totals_finishing,
    calculate_cumulative_totals_kcs,
    calculate_cumulative_totals_prod,
    get_tracking_dashboard_data,
    parse_int_list,
)

XLSX_CONTENT_TYPE = (
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
)


def _safe_excel_cell(val):
    """Prevent Excel formula injection on untrusted string cells."""
    if isinstance(val, str) and val and val[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + val
    return val


def _safe_row(values):
    return [_safe_excel_cell(v) for v in values]


def _format_date(d):
    return d.strftime("%d/%m/%Y") if d else ""


def _format_datetime(dt):
    if not dt:
        return ""
    local_dt = timezone.localtime(dt) if timezone.is_aware(dt) else dt
    return local_dt.strftime("%d/%m/%Y %H:%M:%S")


def _style_dashboard_excel_sheet(ws):
    header_fill = PatternFill(start_color="1E40AF", end_color="1E40AF", fill_type="solid")
    subheader_fill = PatternFill(start_color="2563EB", end_color="2563EB", fill_type="solid")
    header_font = Font(name="Arial", size=10, bold=True, color="FFFFFF")
    data_font = Font(name="Arial", size=9)
    zebra_fill = PatternFill(start_color="F8FAFC", end_color="F8FAFC", fill_type="solid")
    thin_border = Border(
        left=Side(style="thin", color="CBD5E1"),
        right=Side(style="thin", color="CBD5E1"),
        top=Side(style="thin", color="CBD5E1"),
        bottom=Side(style="thin", color="CBD5E1"),
    )
    center_align = Alignment(horizontal="center", vertical="center", wrap_text=True)

    for cell in ws[1]:
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = center_align
        cell.border = thin_border
    ws.row_dimensions[1].height = 26

    for cell in ws[2]:
        cell.fill = subheader_fill
        cell.font = header_font
        cell.alignment = center_align
        cell.border = thin_border
    ws.row_dimensions[2].height = 22

    for r_idx, row in enumerate(ws.iter_rows(min_row=3, max_row=ws.max_row), start=3):
        ws.row_dimensions[r_idx].height = 20
        is_even = r_idx % 2 == 0
        for cell in row:
            cell.font = data_font
            cell.alignment = center_align
            cell.border = thin_border
            if is_even:
                cell.fill = zebra_fill

    for col in ws.columns:
        max_len = max((len(str(cell.value or "")) for cell in col), default=0)
        col_letter = get_column_letter(col[0].column)
        ws.column_dimensions[col_letter].width = max(max_len + 4, 12)


def _apply_common_filters(qs, start_dt=None, end_dt=None, ma_hangs=None, maus=None, nguoi_nhap_names=None, xuongs=None, tos=None):
    if start_dt:
        qs = qs.filter(created_at__gte=start_dt)
    if end_dt:
        qs = qs.filter(created_at__lte=end_dt)
    if nguoi_nhap_names:
        qs = qs.filter(nguoi_nhap__name__in=nguoi_nhap_names)
    if ma_hangs:
        qs = qs.filter(ma_hang__in=ma_hangs)
    if maus:
        qs = qs.filter(mau__in=maus)
    xuong_ints = parse_int_list(xuongs) if xuongs else []
    if xuong_ints:
        qs = qs.filter(xuong__in=xuong_ints)
    to_ints = parse_int_list(tos) if tos else []
    if to_ints:
        qs = qs.filter(to__in=to_ints)
    return qs


def _color_quantity_map():
    return {
        (c.product.name, c.name): c.quantity
        for c in ProductColor.objects.select_related("product").all()
    }


def workbook_to_response(wb, filename):
    response = HttpResponse(content_type=XLSX_CONTENT_TYPE)
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    wb.save(response)
    return response


def build_tracking_workbook(ma_hangs=None, maus=None):
    tracking_data = get_tracking_dashboard_data(
        filter_ma_hang=ma_hangs if ma_hangs else None,
        filter_mau=maus if maus else None,
    )

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Tracking"

    ws.append([
        "Mã hàng", "Màu", "Số lượng",
        "Nhận BTP", "",
        "Vào Chuyền", "",
        "Giữa chuyền", "",
        "Ra Chuyền", "",
        "Thu Hoá", "",
        "Là thành phẩm", "",
        "Nhập Hoàn Thiện", "",
    ])
    ws.append([
        "", "", "",
        "Đã Nhập", "Còn lại",
        "Đã Vào", "Còn lại",
        "Đã Ra", "Còn Lại",
        "Đã Ra", "Còn Lại",
        "Đã Thu", "Còn lại",
        "Đã Làm", "Còn lại",
        "Đã Nhập", "Còn lại",
    ])

    ws.merge_cells("A1:A2")
    ws.merge_cells("B1:B2")
    ws.merge_cells("C1:C2")
    for col_start in range(4, 18, 2):
        ws.merge_cells(start_row=1, start_column=col_start, end_row=1, end_column=col_start + 1)

    for row in ws.iter_rows(min_row=1, max_row=2):
        for cell in row:
            cell.alignment = Alignment(horizontal="center", vertical="center")
            cell.font = Font(bold=True)

    for row in tracking_data:
        ws.append(_safe_row([
            row["ma_hang"],
            row["mau"],
            row["so_luong"],
            row["nhan_btp_nhap"], row["nhan_btp_con"],
            row["vao_chuyen_vao"], row["vao_chuyen_con"],
            row["giua_chuyen_ra"], row["giua_chuyen_con"],
            row["ra_chuyen_ra"], row["ra_chuyen_con"],
            row["thu_hoa_thu"], row["thu_hoa_con"],
            row["la_thanh_pham_lam"], row["la_thanh_pham_con"],
            row["nhap_hoan_thien_nhap"], row["nhap_hoan_thien_con"],
        ]))

    return wb


def build_cut_workbook(user=None, start_dt=None, end_dt=None, ma_hangs=None, maus=None, nguoi_nhap_names=None):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Tổng hợp Cắt"

    ws.append([
        "Người nhập", "Ngày làm việc", "Ngày nhập", "Mã hàng", "Màu", "Tổng ĐH",
        "Cắt chính", "",
        "Cắt lót", "",
        "Cắt Mex", "",
        "Cắt bông", "",
    ])
    ws.append(["", "", "", "", "", "", "Ngày", "Tổng", "Ngày", "Tổng", "Ngày", "Tổng", "Ngày", "Tổng"])

    for col_letter in ["A", "B", "C", "D", "E", "F"]:
        ws.merge_cells(f"{col_letter}1:{col_letter}2")
    for col_start in range(7, 15, 2):
        ws.merge_cells(start_row=1, start_column=col_start, end_row=1, end_column=col_start + 1)

    color_map = _color_quantity_map()
    cut_cumulative_map = calculate_cumulative_totals_cut()

    qs = CutReport.objects.select_related("nguoi_nhap").all().order_by("-created_at")
    if user and getattr(user, "role", None) == "NHA_CAT":
        qs = qs.filter(nguoi_nhap=user)
    qs = _apply_common_filters(qs, start_dt=start_dt, end_dt=end_dt, ma_hangs=ma_hangs, maus=maus, nguoi_nhap_names=nguoi_nhap_names)

    for report in qs:
        key = (report.ma_hang, report.mau)
        totals = cut_cumulative_map.get(report.id, {})
        ws.append(_safe_row([
            report.nguoi_nhap.name if report.nguoi_nhap else "Unknown",
            _format_date(report.ngay_lam_viec),
            _format_datetime(report.created_at),
            report.ma_hang,
            report.mau,
            color_map.get(key, 0),
            report.cat_chinh,
            totals.get("total_cat_chinh", report.cat_chinh or 0),
            report.cat_lot,
            totals.get("total_cat_lot", report.cat_lot or 0),
            report.cat_mex,
            totals.get("total_cat_mex", report.cat_mex or 0),
            report.cat_bong,
            totals.get("total_cat_bong", report.cat_bong or 0),
        ]))

    _style_dashboard_excel_sheet(ws)
    return wb


def build_process_workbook(start_dt=None, end_dt=None, ma_hangs=None, maus=None, nguoi_nhap_names=None, xuongs=None, tos=None):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Tổng hợp Sản xuất"

    ws.append([
        "Người nhập", "Ngày làm việc", "Ngày nhập", "Mã hàng", "Màu", "Xưởng", "Tổ", "Số LĐ", "Tổng ĐH",
        "Nhận BTP", "",
        "Vào chuyền", "",
        "Giữa chuyền", "",
        "Ra chuyền", "",
        "Thu hóa", "",
        "Là thành phẩm", "",
        "Nhập hoàn thiện", "",
    ])
    ws.append([
        "", "", "", "", "", "", "", "", "",
        "Ngày", "Tổng",
        "Ngày", "Tổng",
        "Ngày", "Tổng",
        "Ngày", "Tổng",
        "Ngày", "Tổng",
        "Ngày", "Tổng",
        "Ngày", "Tổng",
    ])

    for col_letter in ["A", "B", "C", "D", "E", "F", "G", "H", "I"]:
        ws.merge_cells(f"{col_letter}1:{col_letter}2")
    for col_start in range(10, 24, 2):
        ws.merge_cells(start_row=1, start_column=col_start, end_row=1, end_column=col_start + 1)

    color_map = _color_quantity_map()
    prod_cumulative_map = calculate_cumulative_totals_prod()

    qs = ProcessReport.objects.select_related("nguoi_nhap").all().order_by("-created_at")
    qs = _apply_common_filters(
        qs, start_dt=start_dt, end_dt=end_dt, ma_hangs=ma_hangs, maus=maus,
        nguoi_nhap_names=nguoi_nhap_names, xuongs=xuongs, tos=tos,
    )

    for report in qs:
        key = (report.ma_hang, report.mau)
        totals = prod_cumulative_map.get(report.id, {})
        ws.append(_safe_row([
            report.nguoi_nhap.name if report.nguoi_nhap else "Unknown",
            _format_date(report.ngay_lam_viec),
            _format_datetime(report.created_at),
            report.ma_hang,
            report.mau,
            report.xuong,
            report.to,
            report.so_luong_ld,
            color_map.get(key, 0),
            report.nhan_btp,
            totals.get("total_nhan_btp", report.nhan_btp or 0),
            report.vao_chuyen,
            totals.get("total_vao_chuyen", report.vao_chuyen or 0),
            report.giua_chuyen,
            totals.get("total_giua_chuyen", report.giua_chuyen or 0),
            report.ra_chuyen,
            totals.get("total_ra_chuyen", report.ra_chuyen or 0),
            report.thu_hoa,
            totals.get("total_thu_hoa", report.thu_hoa or 0),
            report.la_thanh_pham,
            totals.get("total_la_thanh_pham", report.la_thanh_pham or 0),
            report.nhap_hoan_thien,
            totals.get("total_nhap_hoan_thien", report.nhap_hoan_thien or 0),
        ]))

    _style_dashboard_excel_sheet(ws)
    return wb


def build_kcs_workbook(user=None, start_dt=None, end_dt=None, ma_hangs=None, maus=None, nguoi_nhap_names=None, xuongs=None, tos=None):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Tổng hợp KCS"

    ws.append([
        "Người nhập", "Ngày làm việc", "Ngày nhập", "Mã hàng", "Màu", "Xưởng", "Tổ", "Tổng ĐH",
        "Qua tay", "",
        "Đạt", "",
        "Lỗi", "",
        "Tổng đạt", "",
    ])
    ws.append([
        "", "", "", "", "", "", "", "",
        "Ngày", "Tổng",
        "Ngày", "Tổng",
        "Ngày", "Tổng",
        "Ngày", "Tổng",
    ])

    for col_letter in ["A", "B", "C", "D", "E", "F", "G", "H"]:
        ws.merge_cells(f"{col_letter}1:{col_letter}2")
    for col_start in range(9, 17, 2):
        ws.merge_cells(start_row=1, start_column=col_start, end_row=1, end_column=col_start + 1)

    color_map = _color_quantity_map()
    kcs_cumulative_map = calculate_cumulative_totals_kcs()

    qs = KcsReport.objects.select_related("nguoi_nhap").all().order_by("-created_at")
    if user and getattr(user, "role", None) == "KCS":
        qs = qs.filter(nguoi_nhap=user)
    qs = _apply_common_filters(
        qs, start_dt=start_dt, end_dt=end_dt, ma_hangs=ma_hangs, maus=maus,
        nguoi_nhap_names=nguoi_nhap_names, xuongs=xuongs, tos=tos,
    )

    for report in qs:
        key = (report.ma_hang, report.mau)
        totals = kcs_cumulative_map.get(report.id, {})
        ws.append(_safe_row([
            report.nguoi_nhap.name if report.nguoi_nhap else "Unknown",
            _format_date(report.ngay_lam_viec),
            _format_datetime(report.created_at),
            report.ma_hang,
            report.mau,
            report.xuong,
            report.to,
            color_map.get(key, 0),
            report.qua_tay,
            totals.get("total_qua_tay", report.qua_tay or 0),
            report.dat,
            totals.get("total_dat", report.dat or 0),
            report.loi,
            totals.get("total_loi", report.loi or 0),
            report.tong_dat,
            totals.get("total_tong_dat", report.tong_dat or 0),
        ]))

    _style_dashboard_excel_sheet(ws)
    return wb


def build_finishing_workbook(user=None, start_dt=None, end_dt=None, ma_hangs=None, maus=None, nguoi_nhap_names=None):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Tổng hợp Hoàn thiện"

    ws.append([
        "Người nhập", "Ngày làm việc", "Ngày nhập", "Mã hàng", "Màu", "Tổng ĐH", "Tổng Nhập HT",
        "Thẻ bài", "",
        "Gấp hàng", "",
        "Treo/Đóng thùng", "",
    ])
    ws.append([
        "", "", "", "", "", "", "",
        "Ngày", "Tổng",
        "Ngày", "Tổng",
        "Ngày", "Tổng",
    ])

    for col_letter in ["A", "B", "C", "D", "E", "F", "G"]:
        ws.merge_cells(f"{col_letter}1:{col_letter}2")
    for col_start in range(8, 14, 2):
        ws.merge_cells(start_row=1, start_column=col_start, end_row=1, end_column=col_start + 1)

    color_map = _color_quantity_map()
    fin_cumulative_map = calculate_cumulative_totals_finishing()
    prod_nhap_totals_map = {
        (item["ma_hang"], item["mau"]): item["total_nhap_ht"] or 0
        for item in ProcessReport.objects.values("ma_hang", "mau").annotate(total_nhap_ht=Sum("nhap_hoan_thien"))
    }

    qs = FinishingReport.objects.select_related("nguoi_nhap").all().order_by("-created_at")
    if user and getattr(user, "role", None) == "HOAN_THIEN":
        qs = qs.filter(nguoi_nhap=user)
    qs = _apply_common_filters(qs, start_dt=start_dt, end_dt=end_dt, ma_hangs=ma_hangs, maus=maus, nguoi_nhap_names=nguoi_nhap_names)

    for report in qs:
        key = (report.ma_hang, report.mau)
        totals = fin_cumulative_map.get(report.id, {})
        ws.append(_safe_row([
            report.nguoi_nhap.name if report.nguoi_nhap else "Unknown",
            _format_date(report.ngay_lam_viec),
            _format_datetime(report.created_at),
            report.ma_hang,
            report.mau,
            color_map.get(key, 0),
            prod_nhap_totals_map.get(key, 0),
            report.the_bai,
            totals.get("total_the_bai", report.the_bai or 0),
            report.gap_hang,
            totals.get("total_gap_hang", report.gap_hang or 0),
            report.treo_dong_thung,
            totals.get("total_treo_dong_thung", report.treo_dong_thung or 0),
        ]))

    _style_dashboard_excel_sheet(ws)
    return wb
