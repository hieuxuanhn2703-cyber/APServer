import datetime
from django.test import TestCase
from Working.models import AppUser
from Inventory.models import MaterialReceipt, MaterialIssue
from Inventory.services import get_inventory_summary_data


class InventoryServiceTests(TestCase):
    def setUp(self):
        self.kho_user = AppUser.objects.create(
            account="kho_staff", password="123", name="Thủ Kho", role="KHO", is_approved=True
        )
        self.receipt1 = MaterialReceipt.objects.create(
            ngay_nhap=datetime.date(2026, 8, 1),
            ma_hang="AT1", mau="Đen", ten_vat_tu="Vải chính",
            so_luong_kien=10, so_luong=100.5, don_vi="m", nguoi_nhap=self.kho_user,
        )
        self.receipt2 = MaterialReceipt.objects.create(
            ngay_nhap=datetime.date(2026, 8, 2),
            ma_hang="AT1", mau="Đen", ten_vat_tu="Vải lót",
            so_luong_kien=5, so_luong=50.0, don_vi="y", nguoi_nhap=self.kho_user,
        )
        self.issue1 = MaterialIssue.objects.create(
            receipt=self.receipt1,
            ngay_xuat=datetime.date(2026, 8, 3),
            ma_hang="AT1", mau="Đen", ten_vat_tu="Vải chính",
            so_luong_kien=3, so_luong=30.0, don_vi="m",
            nguoi_nhan="NV Sản Xuất", nguoi_xuat=self.kho_user,
        )

    def test_model_str_and_relationships(self):
        self.assertIn("AT1", str(self.receipt1))
        self.assertIn("Vải chính", str(self.receipt1))
        self.assertIn("100.5 m", str(self.receipt1))
        self.assertEqual(self.issue1.receipt, self.receipt1)

    def test_summary_calculation_and_grouping(self):
        summary = get_inventory_summary_data()
        self.assertEqual(len(summary), 2)
        main = next(r for r in summary if r["ten_vat_tu"] == "Vải chính")
        self.assertEqual(main["nhap_kien"], 10)
        self.assertEqual(main["xuat_kien"], 3)
        self.assertEqual(main["con_lai_kien"], 7)
        self.assertAlmostEqual(main["con_lai_so_luong"], 70.5)
        self.assertTrue(main["has_stock"])

    def test_summary_filters(self):
        filtered = get_inventory_summary_data(filter_ten_vat_tu=["Vải lót"])
        self.assertEqual(len(filtered), 1)
        self.assertEqual(filtered[0]["don_vi"], "y")
        self.assertEqual(get_inventory_summary_data(filter_ma_hang=["UNKNOWN"]), [])
