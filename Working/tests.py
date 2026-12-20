import datetime
from django.test import TestCase
from django.utils import timezone
from Working.auth_utils import verify_credentials
from Working.models import (
    AppUser,
    Product,
    ProductColor,
    CutReport,
    ProcessReport,
    KcsReport,
    FinishingReport,
)
from Working.services import (
    parse_date_range,
    clean_filter_options,
    get_cut_dashboard_data,
    get_process_dashboard_data,
    get_kcs_dashboard_data,
    get_finishing_dashboard_data,
    get_tracking_dashboard_data,
    calculate_cumulative_totals_cut,
    calculate_cumulative_totals_prod,
    calculate_cumulative_totals_kcs,
    calculate_cumulative_totals_finishing,
)


class WorkingServiceTests(TestCase):
    def setUp(self):
        self.worker = AppUser.objects.create(
            name="Worker One", account="w1", password="secret", role="BASIC", is_approved=True
        )
        self.prod_a = Product.objects.create(name="A101")
        self.color_red = ProductColor.objects.create(product=self.prod_a, name="Đỏ", quantity=500)
        self.prod_b = Product.objects.create(name="B202")
        self.color_blue = ProductColor.objects.create(product=self.prod_b, name="Xanh", quantity=300)

        today = datetime.date.today()
        self.cut1 = CutReport.objects.create(
            ngay_lam_viec=today, ma_hang="A101", mau="Đỏ", cat_chinh=100, nguoi_nhap=self.worker
        )
        self.cut2 = CutReport.objects.create(
            ngay_lam_viec=today, ma_hang="A101", mau="Đỏ", cat_chinh=50, nguoi_nhap=self.worker
        )
        self.proc1 = ProcessReport.objects.create(
            ngay_lam_viec=today, xuong=1, to=2, size="N/A", ma_hang="A101", mau="Đỏ",
            nhan_btp=120, vao_chuyen=100, ra_chuyen=80, nhap_hoan_thien=60, nguoi_nhap=self.worker
        )
        self.kcs1 = KcsReport.objects.create(
            ngay_lam_viec=today, xuong=1, to=2, ma_hang="A101", mau="Đỏ",
            qua_tay=80, dat=75, loi=5, tong_dat=75, nguoi_nhap=self.worker
        )
        self.fin1 = FinishingReport.objects.create(
            ngay_lam_viec=today, ma_hang="A101", mau="Đỏ",
            the_bai=60, gap_hang=55, treo_dong_thung=50, nguoi_nhap=self.worker
        )

    def test_verify_credentials_exact_match(self):
        self.assertEqual(verify_credentials("w1", "secret"), self.worker)
        self.assertIsNone(verify_credentials("w1", "wrong"))
        self.assertIsNone(verify_credentials("unknown", "secret"))

    def test_parse_date_range(self):
        s, e = parse_date_range("2026-10-01", "2026-10-01", strict=True)
        self.assertTrue(timezone.is_aware(s))
        self.assertTrue(timezone.is_aware(e))
        self.assertEqual(s.hour, 0)
        self.assertEqual(e.hour, 23)
        self.assertEqual(e.minute, 59)
        with self.assertRaises(ValueError):
            parse_date_range("invalid", None, strict=True)
        self.assertEqual(parse_date_range("invalid", None, strict=False), (None, None))

    def test_clean_filter_options_sort(self):
        self.assertEqual(clean_filter_options(["10", "2", "B", "a", "", None, "2"]), ["2", "10", "a", "B"])

    def test_cumulative_running_totals_across_stages(self):
        cut_map = calculate_cumulative_totals_cut()
        self.assertEqual(cut_map[self.cut1.id]["cat_chinh"], 100)
        self.assertEqual(cut_map[self.cut2.id]["cat_chinh"], 150)

        prod_map = calculate_cumulative_totals_prod()
        self.assertEqual(prod_map[self.proc1.id]["ra_chuyen"], 80)

        kcs_map = calculate_cumulative_totals_kcs()
        self.assertEqual(kcs_map[self.kcs1.id]["dat"], 75)

        fin_map = calculate_cumulative_totals_finishing()
        self.assertEqual(fin_map[self.fin1.id]["treo_dong_thung"], 50)

    def test_dashboard_and_tracking_aggregations_and_filters(self):
        cut_data = get_cut_dashboard_data(ma_hangs=["A101"], maus=["Đỏ"])
        self.assertEqual(len(cut_data), 1)
        self.assertEqual(cut_data[0]["total_cat_chinh"], 150)
        self.assertEqual(cut_data[0]["tong_don_hang"], 500)

        proc_data = get_process_dashboard_data(xuongs=[1], tos=[2])
        self.assertEqual(proc_data[0]["total_ra_chuyen"], 80)
        self.assertEqual(get_process_dashboard_data(xuongs=[9]), [])

        kcs_data = get_kcs_dashboard_data(nguoi_nhap_names=["Worker One"])
        self.assertEqual(kcs_data[0]["total_dat"], 75)

        fin_data = get_finishing_dashboard_data(ma_hangs=["A101"])
        self.assertEqual(fin_data[0]["total_the_bai"], 60)

        tracking = get_tracking_dashboard_data(filter_ma_hang=["A101"])
        self.assertEqual(len(tracking), 1)
        self.assertEqual(tracking[0]["so_luong"], 500)
        self.assertEqual(tracking[0]["ra_chuyen"]["lam"], 80)
