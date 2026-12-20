import datetime
from django.test import TestCase
from Working.models import AppUser, Product, ProductColor, ProcessReport
from Accounting.models import ProductPrice, ExportReport, PaymentReport
from Accounting.services import get_dashboard_data, get_team_revenue_data


class AccountingServiceTests(TestCase):
    def setUp(self):
        self.accountant = AppUser.objects.create(
            name="Ke Toan", account="kt1", password="123", role="KE_TOAN", is_approved=True
        )
        self.prod = Product.objects.create(name="AO-POLO-01")
        self.red = ProductColor.objects.create(product=self.prod, name="Đỏ", quantity=1000)
        ProductPrice.objects.create(
            product_color=self.red, don_gia=120000, gia_cm=25000, updated_by=self.accountant
        )
        self.export = ExportReport.objects.create(
            ngay_xuat=datetime.date(2026, 8, 1),
            ma_hang="AO-POLO-01",
            mau="Đỏ",
            so_luong_xuat=200,
            don_gia=120000,
            nguoi_nhap=self.accountant,
        )
        PaymentReport.objects.create(
            product_color=self.red,
            ngay_thanh_toan=datetime.date(2026, 8, 2),
            so_tien=10_000_000,
            nguoi_nhap=self.accountant,
        )
        ProcessReport.objects.create(
            ngay_lam_viec=datetime.date(2026, 8, 5),
            xuong=1,
            to=2,
            size="N/A",
            ma_hang="AO-POLO-01",
            mau="Đỏ",
            ra_chuyen=100,
            nguoi_nhap=self.accountant,
        )

    def test_dashboard_calculations_and_payments(self):
        data = get_dashboard_data(selected_ma_hang="AO-POLO-01")
        self.assertEqual(len(data["rows"]), 1)
        row = data["rows"][0]
        self.assertEqual(row["tong_tien"], 120_000_000)
        self.assertEqual(row["da_xuat"], 200)
        self.assertEqual(row["tien_da_xuat"], 24_000_000)
        self.assertEqual(row["tien_da_thanh_toan"], 10_000_000)
        self.assertEqual(row["tien_chua_thanh_toan"], 14_000_000)
        self.assertEqual(len(row["payments_list"]), 1)

    def test_team_revenue_mathematical_precision(self):
        res = get_team_revenue_data({"tu_ngay": "2026-08-01", "den_ngay": "2026-08-31"})
        self.assertEqual(res["kpi_tong_ra_chuyen"], 100)
        self.assertEqual(res["kpi_tong_tien"], 2_500_000)
        self.assertEqual(len(res["team_summary_list"]), 1)

    def test_team_revenue_filters(self):
        res_match = get_team_revenue_data({"tu_ngay": "", "xuong": "1", "to": "2", "ma_hang": "AO-POLO-01"})
        self.assertEqual(res_match["kpi_tong_tien"], 2_500_000)

        res_empty = get_team_revenue_data({"tu_ngay": "", "xuong": "9"})
        self.assertEqual(res_empty["kpi_tong_tien"], 0)
