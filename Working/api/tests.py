import datetime
import io
import openpyxl
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from Working.models import (
    AppUser,
    Product,
    ProductColor,
    ProductSize,
    CutReport,
    ProcessReport,
    KcsReport,
    FinishingReport,
    DefectReturnReport,
    SampleTakeReport
)

class WorkingAPITestCase(APITestCase):
    def setUp(self):
        self.premium_user = AppUser.objects.create(
            account="admin1",
            password="password123",
            name="Admin",
            role="PREMIUM",
            is_approved=True
        )
        self.basic_user = AppUser.objects.create(
            account="basic1",
            password="password123",
            name="Basic Worker",
            role="BASIC",
            is_approved=True
        )
        self.cut_user = AppUser.objects.create(
            account="cut1",
            password="password123",
            name="Cut Worker",
            role="NHA_CAT",
            is_approved=True
        )
        self.finishing_user = AppUser.objects.create(
            account="finishing1",
            password="password123",
            name="Finishing Worker",
            role="HOAN_THIEN",
            is_approved=True
        )
        self.quan_ly_user = AppUser.objects.create(
            account="quanly1",
            password="password123",
            name="Manager",
            role="QUAN_LY",
            is_approved=True
        )
        self.ke_toan_user = AppUser.objects.create(
            account="ketoan1",
            password="password123",
            name="Accountant",
            role="KE_TOAN",
            is_approved=True
        )
        self.kcs_user = AppUser.objects.create(
            account="kcs1",
            password="password123",
            name="KCS Worker",
            role="KCS",
            is_approved=True
        )
        self.kho_user = AppUser.objects.create(
            account="kho1",
            password="password123",
            name="Warehouse Worker",
            role="KHO",
            is_approved=True
        )
        self.cut_user_2 = AppUser.objects.create(
            account="cut2",
            password="password123",
            name="Cut Worker 2",
            role="NHA_CAT",
            is_approved=True
        )
        self.basic_user_2 = AppUser.objects.create(
            account="basic2",
            password="password123",
            name="Basic Worker 2",
            role="BASIC",
            is_approved=True
        )

        # Catalog setup for tests
        self.prod_a = Product.objects.create(name="A")
        self.color_a_red = ProductColor.objects.create(product=self.prod_a, name="Red", quantity=500)
        self.color_a_yellow = ProductColor.objects.create(product=self.prod_a, name="Yellow", quantity=500)

        self.prod_c = Product.objects.create(name="C")
        self.color_c_green = ProductColor.objects.create(product=self.prod_c, name="Green", quantity=500)

        self.login_url = reverse('api:token_obtain_pair')

    def _get_token(self, account, password):
        resp = self.client.post(self.login_url, {"account": account, "password": password})
        return resp.data['access']

    def test_product_config_crud_permissions(self):
        admin_token = self._get_token('admin1', 'password123')
        ketoan_token = self._get_token('ketoan1', 'password123')
        basic_token = self._get_token('basic1', 'password123')

        # Admin can create product
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + admin_token)
        url = reverse('api:config-products-list')
        resp = self.client.post(url, {"name": "Test Product"})
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)

        # KE_TOAN can create product (matching Working/views.py::config_*)
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + ketoan_token)
        resp = self.client.post(url, {"name": "Test Product KeToan"})
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)

        # Basic cannot create product
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + basic_token)
        resp = self.client.post(url, {"name": "Test Product 2"})
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)

        # Basic can read product
        resp = self.client.get(url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)

    def test_tracking_report_creation_and_owner_isolation(self):
        cut_token = self._get_token('cut1', 'password123')
        basic_token = self._get_token('basic1', 'password123')

        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + cut_token)
        url = reverse('api:reports-cut-list')
        resp = self.client.post(url, {
            "ngay_lam_viec": datetime.date.today(),
            "ma_hang": "A",
            "mau": "Red",
            "size": "M",
            "cat_chinh": 100
        })
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        cut_report_id = resp.data['id']

        # Verify nguoi_nhap is automatically set to cut_user
        report = CutReport.objects.get(id=cut_report_id)
        self.assertEqual(report.nguoi_nhap.id, self.cut_user.id)

        # Try to edit as basic worker (should fail)
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + basic_token)
        url_detail = reverse('api:reports-cut-detail', args=[cut_report_id])
        resp = self.client.patch(url_detail, {"cat_chinh": 200})
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)

        # Try to edit as the owner (must get 403 — only QUAN_LY/PREMIUM may edit)
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + cut_token)
        resp = self.client.patch(url_detail, {"cat_chinh": 200})
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)
        
        # Admin can also edit
        admin_token = self._get_token('admin1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + admin_token)
        resp = self.client.patch(url_detail, {"cat_chinh": 300})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)

    def test_defect_receive_action(self):
        finishing_token = self._get_token('finishing1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + finishing_token)
        
        # Create a defect return
        url = reverse('api:exceptions-defects-list')
        resp = self.client.post(url, {
            "ngay_tra": datetime.date.today(),
            "ma_hang": "A",
            "mau": "Red",
            "xuong": 1,
            "to": 1,
            "so_luong_tra": 10
        })
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        defect_id = resp.data['id']
        
        # Receive action
        receive_url = reverse('api:exceptions-defects-receive', args=[defect_id])
        
        # Try receiving 15 (exceeds 10)
        resp = self.client.post(receive_url, {"quantity": 15})
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        
        # Try receiving 4 (valid)
        resp = self.client.post(receive_url, {"quantity": 4, "ghi_chu": "Lần 1"})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['so_luong_nhan_lai'], 4)
        
        # Try receiving 7 (exceeds remaining 6)
        resp = self.client.post(receive_url, {"quantity": 7})
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_dashboard_access(self):
        admin_token = self._get_token('admin1', 'password123')
        basic_token = self._get_token('basic1', 'password123')
        
        url = reverse('api:dashboard-cut')
        
        # Basic worker cannot see dashboard
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + basic_token)
        resp = self.client.get(url)
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)
        
        # Admin can see dashboard
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + admin_token)
        resp = self.client.get(url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)

    def test_appuser_security(self):
        admin_token = self._get_token('admin1', 'password123')
        quan_ly_token = self._get_token('quanly1', 'password123')
        
        # Test that user list does not expose passwords
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + admin_token)
        url = reverse('api:users-list')
        resp = self.client.get(url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        
        if len(resp.data.get('results', [])) > 0:
            first_user = resp.data['results'][0]
            self.assertNotIn('password', first_user)

        # PREMIUM can PATCH role/is_approved/name without sending password
        url_detail = reverse('api:users-detail', args=[self.basic_user.id])
        patch_resp = self.client.patch(url_detail, {"name": "Updated Basic", "is_approved": True})
        self.assertEqual(patch_resp.status_code, status.HTTP_200_OK)
        self.basic_user.refresh_from_db()
        self.assertEqual(self.basic_user.name, "Updated Basic")
        self.assertEqual(self.basic_user.password, "password123")

        # QUAN_LY must get 403 on /api/v1/working/users/ (only PREMIUM can manage accounts)
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + quan_ly_token)
        resp_mgr_list = self.client.get(url)
        self.assertEqual(resp_mgr_list.status_code, status.HTTP_403_FORBIDDEN)
        resp_mgr_patch = self.client.patch(url_detail, {"role": "KCS"})
        self.assertEqual(resp_mgr_patch.status_code, status.HTTP_403_FORBIDDEN)
            
        # Basic cannot access users endpoint
        basic_token = self._get_token('basic1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + basic_token)
        resp = self.client.patch(url_detail, {"role": "PREMIUM", "is_approved": True})
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)

        # PREMIUM does not see self in list and gets 400 on invalid role or ProtectedError deletion
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + admin_token)
        list_resp = self.client.get(url)
        listed_ids = [u['id'] for u in list_resp.data.get('results', [])]
        self.assertNotIn(self.premium_user.id, listed_ids)

        invalid_role_resp = self.client.patch(url_detail, {"role": "INVALID_ROLE"})
        self.assertEqual(invalid_role_resp.status_code, status.HTTP_400_BAD_REQUEST)

        # Create a CutReport owned by cut_user so deleting cut_user triggers ProtectedError -> 400
        CutReport.objects.create(
            ngay_lam_viec=datetime.date.today(),
            ma_hang="A",
            mau="Red",
            size="M",
            cat_chinh=10,
            nguoi_nhap=self.cut_user,
        )
        cut_detail = reverse('api:users-detail', args=[self.cut_user.id])
        del_protected = self.client.delete(cut_detail)
        self.assertEqual(del_protected.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('error', del_protected.data)

        # Duplicate ProductColor (A, Red) should return 400
        color_url = reverse('api:config-colors-list')
        dup_color_resp = self.client.post(color_url, {
            "product": self.prod_a.id,
            "name": "Red",
            "quantity": 100,
        })
        self.assertEqual(dup_color_resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_strict_role_isolation_for_creation(self):
        basic_token = self._get_token('basic1', 'password123')
        
        # Basic worker tries to create CutReport (should fail, needs NHA_CAT)
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + basic_token)
        url = reverse('api:reports-cut-list')
        resp = self.client.post(url, {
            "ngay_lam_viec": datetime.date.today(),
            "ma_hang": "B",
            "mau": "Blue",
            "size": "M",
            "cat_chinh": 10
        })
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)

    def test_nguoi_nhap_spoofing(self):
        cut_token = self._get_token('cut1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + cut_token)
        url = reverse('api:reports-cut-list')
        resp = self.client.post(url, {
            "ngay_lam_viec": datetime.date.today(),
            "ma_hang": "C",
            "mau": "Green",
            "size": "M",
            "cat_chinh": 10,
            "nguoi_nhap": self.admin_user.id if hasattr(self, 'admin_user') else self.premium_user.id
        })
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        cut_report_id = resp.data['id']
        
        # Verify nguoi_nhap is the actual authenticated user, NOT the spoofed one
        report = CutReport.objects.get(id=cut_report_id)
        self.assertEqual(report.nguoi_nhap.id, self.cut_user.id)

    def test_dashboard_permissions_and_ke_toan_access(self):
        """
        GAP-PROD-02 & Section 12/23:
        Verify all 5 dashboard endpoints reject unauthenticated (401),
        allow PREMIUM, QUAN_LY, and KE_TOAN (200),
        and reject worker roles BASIC, KHO, NHA_CAT, KCS, HOAN_THIEN (403).
        """
        dashboard_urls = [
            reverse('api:dashboard-cut'),
            reverse('api:dashboard-process'),
            reverse('api:dashboard-kcs'),
            reverse('api:dashboard-finishing'),
            reverse('api:dashboard-tracking'),
        ]

        # 1. Unauthenticated -> 401
        self.client.credentials()
        for url in dashboard_urls:
            resp = self.client.get(url)
            self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED, f"Unauthenticated should get 401 on {url}")

        # 2. Authorized roles -> 200
        authorized_users = [
            ('admin1', 'PREMIUM'),
            ('quanly1', 'QUAN_LY'),
            ('ketoan1', 'KE_TOAN'),
        ]
        for account, role_name in authorized_users:
            token = self._get_token(account, 'password123')
            self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + token)
            for url in dashboard_urls:
                resp = self.client.get(url)
                self.assertEqual(
                    resp.status_code,
                    status.HTTP_200_OK,
                    f"Role {role_name} should get 200 on {url}, got {resp.status_code}"
                )

        # 3. Unauthorized worker roles -> 403
        unauthorized_users = [
            ('basic1', 'BASIC'),
            ('kho1', 'KHO'),
            ('cut1', 'NHA_CAT'),
            ('kcs1', 'KCS'),
            ('finishing1', 'HOAN_THIEN'),
        ]
        for account, role_name in unauthorized_users:
            token = self._get_token(account, 'password123')
            self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + token)
            for url in dashboard_urls:
                resp = self.client.get(url)
                self.assertEqual(
                    resp.status_code,
                    status.HTTP_403_FORBIDDEN,
                    f"Role {role_name} should get 403 on {url}, got {resp.status_code}"
                )

    def test_tracking_dashboard_data_shape_and_calculations(self):
        """
        GAP-PROD-01 & Section 23:
        Verify tracking API data shape, 7 stages, order quantities, completed values,
        and remaining calculations including negative balances.
        """
        p1 = Product.objects.create(name="TRACK_PROD_1")
        c1 = ProductColor.objects.create(product=p1, name="Do", quantity=1000)
        c2 = ProductColor.objects.create(product=p1, name="Xanh", quantity=500)

        # Process report exceeding order quantity for Do: nhan_btp = 600 + 500 = 1100 > 1000
        ProcessReport.objects.create(
            nguoi_nhap=self.basic_user,
            ngay_lam_viec=datetime.date.today(),
            ma_hang="TRACK_PROD_1",
            mau="Do",
            xuong=1,
            to=1,
            nhan_btp=600,
            vao_chuyen=550,
            giua_chuyen=500,
            ra_chuyen=450,
            thu_hoa=400,
            la_thanh_pham=350,
            nhap_hoan_thien=300
        )
        ProcessReport.objects.create(
            nguoi_nhap=self.basic_user,
            ngay_lam_viec=datetime.date.today(),
            ma_hang="TRACK_PROD_1",
            mau="Do",
            xuong=1,
            to=2,
            nhan_btp=500,
            vao_chuyen=400,
            giua_chuyen=300,
            ra_chuyen=200,
            thu_hoa=100,
            la_thanh_pham=50,
            nhap_hoan_thien=20
        )

        admin_token = self._get_token('admin1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + admin_token)
        url = reverse('api:dashboard-tracking')
        resp = self.client.get(url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)

        # Locate the specific item in tracking data
        items = [i for i in resp.data if i['ma_hang'] == "TRACK_PROD_1" and i['mau'] == "Do"]
        self.assertEqual(len(items), 1)
        item = items[0]

        # Verify order quantity
        self.assertEqual(item['so_luong'], 1000)

        # Stage 1: nhan_btp -> lam = 1100, con = 1000 - 1100 = -100 (negative balance verified)
        self.assertEqual(item['nhan_btp']['lam'], 1100)
        self.assertEqual(item['nhan_btp']['con'], -100)

        # Stage 2: vao_chuyen -> lam = 950, con = 50
        self.assertEqual(item['vao_chuyen']['lam'], 950)
        self.assertEqual(item['vao_chuyen']['con'], 50)

        # Stage 3: giua_chuyen -> lam = 800, con = 200
        self.assertEqual(item['giua_chuyen']['lam'], 800)
        self.assertEqual(item['giua_chuyen']['con'], 200)

        # Stage 4: ra_chuyen -> lam = 650, con = 350
        self.assertEqual(item['ra_chuyen']['lam'], 650)
        self.assertEqual(item['ra_chuyen']['con'], 350)

        # Stage 5: thu_hoa -> lam = 500, con = 500
        self.assertEqual(item['thu_hoa']['lam'], 500)
        self.assertEqual(item['thu_hoa']['con'], 500)

        # Stage 6: la_thanh_pham -> lam = 400, con = 600
        self.assertEqual(item['la_thanh_pham']['lam'], 400)
        self.assertEqual(item['la_thanh_pham']['con'], 600)

        # Stage 7: nhap_hoan_thien -> lam = 320, con = 680
        self.assertEqual(item['nhap_hoan_thien']['lam'], 320)
        self.assertEqual(item['nhap_hoan_thien']['con'], 680)

        # Verify legacy flat keys compatibility
        self.assertEqual(item['nhan_btp_nhap'], 1100)
        self.assertEqual(item['nhan_btp_con'], -100)
        self.assertEqual(item['nhap_hoan_thien_nhap'], 320)
        self.assertEqual(item['nhap_hoan_thien_con'], 680)

    def test_tracking_dashboard_filters(self):
        """
        Verify tracking API filtering by ma_hang, mau, and both.
        """
        p1 = Product.objects.create(name="FILTER_P1")
        ProductColor.objects.create(product=p1, name="Red", quantity=100)
        ProductColor.objects.create(product=p1, name="Blue", quantity=200)

        p2 = Product.objects.create(name="FILTER_P2")
        ProductColor.objects.create(product=p2, name="Red", quantity=300)

        admin_token = self._get_token('admin1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + admin_token)
        url = reverse('api:dashboard-tracking')

        # Filter by ma_hang
        resp = self.client.get(f"{url}?ma_hang=FILTER_P1")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        for item in resp.data:
            self.assertEqual(item['ma_hang'], "FILTER_P1")
        self.assertEqual({i['mau'] for i in resp.data}, {"Red", "Blue"})

        # Filter by mau
        resp = self.client.get(f"{url}?mau=Blue")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resp.data), 1)
        self.assertEqual(resp.data[0]['ma_hang'], "FILTER_P1")
        self.assertEqual(resp.data[0]['mau'], "Blue")

        # Filter by both ma_hang and mau
        resp = self.client.get(f"{url}?ma_hang=FILTER_P2&mau=Red")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resp.data), 1)
        self.assertEqual(resp.data[0]['ma_hang'], "FILTER_P2")
        self.assertEqual(resp.data[0]['mau'], "Red")

    def test_cumulative_totals_activity_log_cut(self):
        """
        GAP-PROD-03:
        Verify CutReport cumulative totals with ?with_totals=true
        and backwards compatibility when omitted.
        """
        p = Product.objects.create(name="CUMUL_CUT")
        ProductColor.objects.create(product=p, name="Navy", quantity=2000)

        # Create reports chronologically
        r1 = CutReport.objects.create(
            nguoi_nhap=self.cut_user,
            ngay_lam_viec=datetime.date(2026, 9, 1),
            ma_hang="CUMUL_CUT",
            mau="Navy",
            size="M",
            cat_chinh=100,
            cat_lot=80,
            cat_mex=50,
            cat_bong=40
        )
        r2 = CutReport.objects.create(
            nguoi_nhap=self.cut_user,
            ngay_lam_viec=datetime.date(2026, 9, 2),
            ma_hang="CUMUL_CUT",
            mau="Navy",
            size="M",
            cat_chinh=50,
            cat_lot=40,
            cat_mex=30,
            cat_bong=20
        )
        r3 = CutReport.objects.create(
            nguoi_nhap=self.cut_user,
            ngay_lam_viec=datetime.date(2026, 9, 3),
            ma_hang="CUMUL_CUT",
            mau="Navy",
            size="M",
            cat_chinh=25,
            cat_lot=20,
            cat_mex=10,
            cat_bong=5
        )

        admin_token = self._get_token('admin1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + admin_token)
        url = reverse('api:reports-cut-list')

        # 1. Without with_totals: standard response without cumulative fields
        resp = self.client.get(f"{url}?ma_hang=CUMUL_CUT")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        results = resp.data['results']
        self.assertGreaterEqual(len(results), 3)
        self.assertNotIn('cumulative', results[0])
        self.assertNotIn('tong_don_hang', results[0])

        # 2. With with_totals=true: contains cumulative fields and tong_don_hang
        resp_totals = self.client.get(f"{url}?ma_hang=CUMUL_CUT&with_totals=true")
        self.assertEqual(resp_totals.status_code, status.HTTP_200_OK)
        results_totals = {r['id']: r for r in resp_totals.data['results']}

        # Verify r1: cumulative = 100, 80, 50, 40
        data_r1 = results_totals[r1.id]
        self.assertEqual(data_r1['cumulative']['cat_chinh'], 100)
        self.assertEqual(data_r1['cumulative']['cat_lot'], 80)
        self.assertEqual(data_r1['cumulative']['cat_mex'], 50)
        self.assertEqual(data_r1['cumulative']['cat_bong'], 40)
        self.assertEqual(data_r1['tong_don_hang'], 2000)

        # Verify r2: cumulative = 150, 120, 80, 60
        data_r2 = results_totals[r2.id]
        self.assertEqual(data_r2['cumulative']['cat_chinh'], 150)
        self.assertEqual(data_r2['cumulative']['cat_lot'], 120)
        self.assertEqual(data_r2['cumulative']['cat_mex'], 80)
        self.assertEqual(data_r2['cumulative']['cat_bong'], 60)

        # Verify r3: cumulative = 175, 140, 90, 65
        data_r3 = results_totals[r3.id]
        self.assertEqual(data_r3['cumulative']['cat_chinh'], 175)
        self.assertEqual(data_r3['cumulative']['cat_lot'], 140)
        self.assertEqual(data_r3['cumulative']['cat_mex'], 90)
        self.assertEqual(data_r3['cumulative']['cat_bong'], 65)

    def test_cumulative_totals_activity_log_process(self):
        """
        GAP-PROD-03:
        Verify ProcessReport cumulative totals with grouping boundary (ma_hang, mau, xuong, to).
        """
        p = Product.objects.create(name="CUMUL_PROD")
        ProductColor.objects.create(product=p, name="Den", quantity=1500)

        # Group 1: (CUMUL_PROD, Den, X1, T1)
        r1 = ProcessReport.objects.create(
            nguoi_nhap=self.basic_user,
            ngay_lam_viec=datetime.date(2026, 9, 1),
            ma_hang="CUMUL_PROD",
            mau="Den",
            xuong=1,
            to=1,
            nhan_btp=100,
            vao_chuyen=90,
            giua_chuyen=80,
            ra_chuyen=70,
            thu_hoa=60,
            la_thanh_pham=50,
            nhap_hoan_thien=40
        )
        r2 = ProcessReport.objects.create(
            nguoi_nhap=self.basic_user,
            ngay_lam_viec=datetime.date(2026, 9, 2),
            ma_hang="CUMUL_PROD",
            mau="Den",
            xuong=1,
            to=1,
            nhan_btp=50,
            vao_chuyen=40,
            giua_chuyen=30,
            ra_chuyen=20,
            thu_hoa=10,
            la_thanh_pham=10,
            nhap_hoan_thien=10
        )

        # Group 2: different xuong -> (CUMUL_PROD, Den, X2, T1)
        r3 = ProcessReport.objects.create(
            nguoi_nhap=self.basic_user,
            ngay_lam_viec=datetime.date(2026, 9, 3),
            ma_hang="CUMUL_PROD",
            mau="Den",
            xuong=2,
            to=1,
            nhan_btp=30,
            vao_chuyen=25,
            giua_chuyen=20,
            ra_chuyen=15,
            thu_hoa=10,
            la_thanh_pham=5,
            nhap_hoan_thien=5
        )

        admin_token = self._get_token('admin1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + admin_token)
        url = reverse('api:reports-process-list')

        resp = self.client.get(f"{url}?ma_hang=CUMUL_PROD&with_totals=true")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        results = {r['id']: r for r in resp.data['results']}

        # r1
        self.assertEqual(results[r1.id]['cumulative']['nhan_btp'], 100)
        self.assertEqual(results[r1.id]['cumulative']['nhap_hoan_thien'], 40)

        # r2 (same group as r1) -> 100 + 50 = 150, 40 + 10 = 50
        self.assertEqual(results[r2.id]['cumulative']['nhan_btp'], 150)
        self.assertEqual(results[r2.id]['cumulative']['nhap_hoan_thien'], 50)

        # r3 (different group: X2) -> strictly 30 and 5 (does NOT accumulate with X1)
        self.assertEqual(results[r3.id]['cumulative']['nhan_btp'], 30)
        self.assertEqual(results[r3.id]['cumulative']['nhap_hoan_thien'], 5)

    def test_cumulative_totals_activity_log_kcs_and_finishing(self):
        """
        GAP-PROD-03:
        Verify KCS and Finishing reports cumulative totals with ?with_totals=true.
        """
        p = Product.objects.create(name="CUMUL_KF")
        ProductColor.objects.create(product=p, name="Trang", quantity=800)

        # KCS Reports
        k1 = KcsReport.objects.create(
            nguoi_nhap=self.kcs_user,
            ngay_lam_viec=datetime.date(2026, 9, 1),
            ma_hang="CUMUL_KF",
            mau="Trang",
            qua_tay=100,
            dat=90,
            loi=10,
            tong_dat=90
        )
        k2 = KcsReport.objects.create(
            nguoi_nhap=self.kcs_user,
            ngay_lam_viec=datetime.date(2026, 9, 2),
            ma_hang="CUMUL_KF",
            mau="Trang",
            qua_tay=60,
            dat=55,
            loi=5,
            tong_dat=55
        )

        # Finishing Reports
        f1 = FinishingReport.objects.create(
            nguoi_nhap=self.finishing_user,
            ngay_lam_viec=datetime.date(2026, 9, 1),
            ma_hang="CUMUL_KF",
            mau="Trang",
            the_bai=80,
            gap_hang=70,
            treo_dong_thung=60
        )
        f2 = FinishingReport.objects.create(
            nguoi_nhap=self.finishing_user,
            ngay_lam_viec=datetime.date(2026, 9, 2),
            ma_hang="CUMUL_KF",
            mau="Trang",
            the_bai=40,
            gap_hang=30,
            treo_dong_thung=20
        )

        admin_token = self._get_token('admin1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + admin_token)

        # Test KCS with totals
        kcs_url = reverse('api:reports-kcs-list')
        resp_kcs = self.client.get(f"{kcs_url}?ma_hang=CUMUL_KF&with_totals=true")
        self.assertEqual(resp_kcs.status_code, status.HTTP_200_OK)
        kcs_results = {r['id']: r for r in resp_kcs.data['results']}
        self.assertEqual(kcs_results[k1.id]['cumulative']['qua_tay'], 100)
        self.assertEqual(kcs_results[k1.id]['cumulative']['tong_dat'], 90)
        self.assertEqual(kcs_results[k2.id]['cumulative']['qua_tay'], 160)
        self.assertEqual(kcs_results[k2.id]['cumulative']['tong_dat'], 145)

        # Test Finishing with totals
        finishing_url = reverse('api:reports-finishing-list')
        resp_fin = self.client.get(f"{finishing_url}?ma_hang=CUMUL_KF&with_totals=true")
        self.assertEqual(resp_fin.status_code, status.HTTP_200_OK)
        fin_results = {r['id']: r for r in resp_fin.data['results']}
        self.assertEqual(fin_results[f1.id]['cumulative']['the_bai'], 80)
        self.assertEqual(fin_results[f1.id]['cumulative']['treo_dong_thung'], 60)
        self.assertEqual(fin_results[f2.id]['cumulative']['the_bai'], 120)
        self.assertEqual(fin_results[f2.id]['cumulative']['treo_dong_thung'], 80)
        self.assertEqual(fin_results[f2.id]['tong_don_hang'], 800)

    def test_unauthenticated_requests(self):
        """
        Phase 4D-1: Unauthenticated requests to worker and config endpoints must return 401.
        """
        self.client.credentials()  # Clear auth
        urls = [
            reverse('api:reports-cut-list'),
            reverse('api:reports-process-list'),
            reverse('api:reports-kcs-list'),
            reverse('api:reports-finishing-list'),
            reverse('api:exceptions-defects-list'),
            reverse('api:exceptions-samples-list'),
            reverse('api:config-cascade'),
        ]
        for u in urls:
            resp = self.client.get(u)
            self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED, f"GET {u} should return 401")
            resp_post = self.client.post(u, {})
            self.assertEqual(resp_post.status_code, status.HTTP_401_UNAUTHORIZED, f"POST {u} should return 401")

    def test_worker_role_permission_matrix_create(self):
        """
        Phase 4D-1 Task A:
        Verify production report CREATE authorization:
        - BASIC: can create Process, denied on Cut, Kcs, Finishing
        - NHA_CAT: can create Cut, denied on Process, Kcs, Finishing
        - KCS: can create Kcs, denied on Cut, Process, Finishing
        - HOAN_THIEN: can create Finishing, denied on Cut, Process, Kcs
        - QUAN_LY & PREMIUM: can create across all 4 workflows
        - KHO & KE_TOAN: denied on all 4 workflows
        """
        endpoints = {
            'cut': (reverse('api:reports-cut-list'), {'ngay_lam_viec': datetime.date.today(), 'ma_hang': 'A', 'mau': 'Red', 'cat_chinh': 10}),
            'process': (reverse('api:reports-process-list'), {'ngay_lam_viec': datetime.date.today(), 'xuong': 1, 'to': 1, 'size': 'M', 'ma_hang': 'A', 'mau': 'Red', 'nhan_btp': 10}),
            'kcs': (reverse('api:reports-kcs-list'), {'ngay_lam_viec': datetime.date.today(), 'xuong': 1, 'to': 1, 'ma_hang': 'A', 'mau': 'Red', 'qua_tay': 10, 'dat': 10}),
            'finishing': (reverse('api:reports-finishing-list'), {'ngay_lam_viec': datetime.date.today(), 'ma_hang': 'A', 'mau': 'Red', 'the_bai': 10}),
        }

        roles_permissions = [
            ('cut1', {'cut'}),
            ('basic1', {'process'}),
            ('kcs1', {'kcs'}),
            ('finishing1', {'finishing'}),
            ('quanly1', {'cut', 'process', 'kcs', 'finishing'}),
            ('admin1', {'cut', 'process', 'kcs', 'finishing'}),
            ('kho1', set()),
            ('ketoan1', set()),
        ]

        for account, allowed_set in roles_permissions:
            token = self._get_token(account, 'password123')
            self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + token)
            for ep_key, (url, payload) in endpoints.items():
                resp = self.client.post(url, payload)
                if ep_key in allowed_set:
                    self.assertEqual(resp.status_code, status.HTTP_201_CREATED, f"User {account} should be allowed to POST {ep_key}, got {resp.status_code}: {resp.data}")
                else:
                    self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN, f"User {account} should be forbidden to POST {ep_key}, got {resp.status_code}")

    def test_ke_toan_read_only_and_write_blocked(self):
        """
        Phase 4D-1: KE_TOAN role can read report lists (for production activity dashboard),
        but is strictly forbidden from creating, updating, or deleting worker reports.
        """
        ke_toan_token = self._get_token('ketoan1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + ke_toan_token)

        # GET list allowed
        list_urls = [
            reverse('api:reports-cut-list'),
            reverse('api:reports-process-list'),
            reverse('api:reports-kcs-list'),
            reverse('api:reports-finishing-list'),
        ]
        for u in list_urls:
            resp = self.client.get(u)
            self.assertEqual(resp.status_code, status.HTTP_200_OK, f"KE_TOAN should be allowed GET {u}")

        # POST denied
        post_cases = [
            (reverse('api:reports-cut-list'), {'ngay_lam_viec': datetime.date.today(), 'ma_hang': 'A', 'mau': 'Red', 'cat_chinh': 10}),
            (reverse('api:reports-process-list'), {'ngay_lam_viec': datetime.date.today(), 'xuong': 1, 'to': 1, 'ma_hang': 'A', 'mau': 'Red', 'nhan_btp': 10}),
            (reverse('api:reports-kcs-list'), {'ngay_lam_viec': datetime.date.today(), 'xuong': 1, 'to': 1, 'ma_hang': 'A', 'mau': 'Red', 'qua_tay': 10, 'dat': 10}),
            (reverse('api:reports-finishing-list'), {'ngay_lam_viec': datetime.date.today(), 'ma_hang': 'A', 'mau': 'Red', 'the_bai': 10}),
            (reverse('api:exceptions-defects-list'), {'ngay_tra': datetime.date.today(), 'ma_hang': 'A', 'mau': 'Red', 'xuong': 1, 'to': 1, 'so_luong_tra': 5}),
            (reverse('api:exceptions-samples-list'), {'ngay_lay': datetime.date.today(), 'ma_hang': 'A', 'mau': 'Red', 'nguoi_lay': 'Test', 'so_luong_lay': 5}),
        ]
        for url, payload in post_cases:
            resp = self.client.post(url, payload)
            self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN, f"KE_TOAN should be forbidden POST {url}")

    def test_worker_ownership_and_queryset_isolation(self):
        """
        Phase 4D-1 Task B:
        Enforce ownership at queryset level:
        - Worker A creates a report
        - Worker A can list and retrieve it
        - Worker B (same role) CANNOT see it in list (count=0)
        - Worker B requesting detail returns 404 Not Found (not leaking existence)
        - Worker B requesting PATCH returns 404 Not Found
        - Worker B requesting DELETE returns 404 Not Found
        - QUAN_LY and PREMIUM see all records in list and can retrieve/update/delete
        """
        cut_token_1 = self._get_token('cut1', 'password123')
        cut_token_2 = self._get_token('cut2', 'password123')
        quan_ly_token = self._get_token('quanly1', 'password123')
        admin_token = self._get_token('admin1', 'password123')

        # 1. Cut Worker 1 creates report
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + cut_token_1)
        resp = self.client.post(reverse('api:reports-cut-list'), {
            'ngay_lam_viec': datetime.date.today(),
            'ma_hang': 'A',
            'mau': 'Red',
            'cat_chinh': 150
        })
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        report_id = resp.data['id']

        # Worker 1 lists -> report present
        resp = self.client.get(reverse('api:reports-cut-list'))
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        user_1_ids = [r['id'] for r in resp.data['results']]
        self.assertIn(report_id, user_1_ids)

        # Worker 1 retrieves detail -> 200
        detail_url = reverse('api:reports-cut-detail', args=[report_id])
        resp = self.client.get(detail_url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)

        # Worker 1 CANNOT PATCH or DELETE their own report -> 403 Forbidden
        resp = self.client.patch(detail_url, {'cat_chinh': 175})
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN, "Worker A patching own report must get 403")
        resp = self.client.delete(detail_url)
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN, "Worker A deleting own report must get 403")

        # 2. Cut Worker 2 lists -> report NOT present
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + cut_token_2)
        resp = self.client.get(reverse('api:reports-cut-list'))
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        user_2_ids = [r['id'] for r in resp.data['results']]
        self.assertNotIn(report_id, user_2_ids)

        # Cut Worker 2 gets detail -> 404 Not Found
        resp = self.client.get(detail_url)
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND, "Worker B accessing Worker A's report must get 404")

        # Cut Worker 2 patches/deletes detail -> 403 Forbidden (permission denied before object fetch)
        resp = self.client.patch(detail_url, {'cat_chinh': 999})
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN, "Worker B patching Worker A's report must get 403")

        resp = self.client.delete(detail_url)
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN, "Worker B deleting Worker A's report must get 403")

        # 3. QUAN_LY lists -> sees report
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + quan_ly_token)
        resp = self.client.get(reverse('api:reports-cut-list'))
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        ql_ids = [r['id'] for r in resp.data['results']]
        self.assertIn(report_id, ql_ids)

        # QUAN_LY updates detail -> 200
        resp = self.client.patch(detail_url, {'cat_chinh': 180})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['cat_chinh'], 180)

        # 4. PREMIUM can delete -> 204
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + admin_token)
        resp = self.client.delete(detail_url)
        self.assertEqual(resp.status_code, status.HTTP_204_NO_CONTENT)

    def test_nguoi_nhap_anti_spoofing_and_immutability(self):
        """
        Phase 4D-1 Task C:
        Verify client cannot spoof nguoi_nhap on creation,
        and cannot change nguoi_nhap via PATCH.
        """
        cut_token = self._get_token('cut1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + cut_token)

        # Create with spoofed nguoi_nhap
        resp = self.client.post(reverse('api:reports-cut-list'), {
            'ngay_lam_viec': datetime.date.today(),
            'ma_hang': 'A',
            'mau': 'Red',
            'cat_chinh': 100,
            'nguoi_nhap': self.premium_user.id
        })
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        report_id = resp.data['id']

        report = CutReport.objects.get(id=report_id)
        self.assertEqual(report.nguoi_nhap_id, self.cut_user.id, "nguoi_nhap must be request.user, not client spoofed ID")

        # Worker cannot PATCH own report -> 403; QUAN_LY patches with spoofed nguoi_nhap -> owner stays cut_user
        detail_url = reverse('api:reports-cut-detail', args=[report_id])
        self.assertEqual(self.client.patch(detail_url, {'cat_chinh': 120}).status_code, status.HTTP_403_FORBIDDEN)

        quan_ly_token = self._get_token('quanly1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + quan_ly_token)
        resp = self.client.patch(detail_url, {
            'nguoi_nhap': self.quan_ly_user.id,
            'cat_chinh': 120
        })
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        report.refresh_from_db()
        self.assertEqual(report.nguoi_nhap_id, self.cut_user.id, "nguoi_nhap must remain original creator after PATCH")

    def test_product_color_validation_all_serializers(self):
        """
        Phase 4D-1 Task D:
        ProductColorValidationMixin tests across all 6 report endpoints:
        - Valid pair -> 201
        - Invalid color for valid product -> 400
        - Nonexistent product -> 400
        - PATCH valid pair to invalid color -> 400
        """
        test_suites = [
            ('cut', 'cut1', reverse('api:reports-cut-list'), {
                'valid': {'ngay_lam_viec': datetime.date.today(), 'ma_hang': 'A', 'mau': 'Red', 'cat_chinh': 10},
                'invalid_color': {'ngay_lam_viec': datetime.date.today(), 'ma_hang': 'A', 'mau': 'Green', 'cat_chinh': 10},
                'nonexistent_prod': {'ngay_lam_viec': datetime.date.today(), 'ma_hang': 'INVALID_PROD', 'mau': 'Red', 'cat_chinh': 10},
            }, 'reports-cut-detail'),
            ('process', 'basic1', reverse('api:reports-process-list'), {
                'valid': {'ngay_lam_viec': datetime.date.today(), 'xuong': 1, 'to': 1, 'size': 'M', 'ma_hang': 'A', 'mau': 'Red', 'nhan_btp': 10},
                'invalid_color': {'ngay_lam_viec': datetime.date.today(), 'xuong': 1, 'to': 1, 'size': 'M', 'ma_hang': 'A', 'mau': 'Green', 'nhan_btp': 10},
                'nonexistent_prod': {'ngay_lam_viec': datetime.date.today(), 'xuong': 1, 'to': 1, 'size': 'M', 'ma_hang': 'INVALID_PROD', 'mau': 'Red', 'nhan_btp': 10},
            }, 'reports-process-detail'),
            ('kcs', 'kcs1', reverse('api:reports-kcs-list'), {
                'valid': {'ngay_lam_viec': datetime.date.today(), 'xuong': 1, 'to': 1, 'ma_hang': 'A', 'mau': 'Red', 'qua_tay': 10, 'dat': 10},
                'invalid_color': {'ngay_lam_viec': datetime.date.today(), 'xuong': 1, 'to': 1, 'ma_hang': 'A', 'mau': 'Green', 'qua_tay': 10, 'dat': 10},
                'nonexistent_prod': {'ngay_lam_viec': datetime.date.today(), 'xuong': 1, 'to': 1, 'ma_hang': 'INVALID_PROD', 'mau': 'Red', 'qua_tay': 10, 'dat': 10},
            }, 'reports-kcs-detail'),
            ('finishing', 'finishing1', reverse('api:reports-finishing-list'), {
                'valid': {'ngay_lam_viec': datetime.date.today(), 'ma_hang': 'A', 'mau': 'Red', 'the_bai': 10},
                'invalid_color': {'ngay_lam_viec': datetime.date.today(), 'ma_hang': 'A', 'mau': 'Green', 'the_bai': 10},
                'nonexistent_prod': {'ngay_lam_viec': datetime.date.today(), 'ma_hang': 'INVALID_PROD', 'mau': 'Red', 'the_bai': 10},
            }, 'reports-finishing-detail'),
            ('defects', 'finishing1', reverse('api:exceptions-defects-list'), {
                'valid': {'ngay_tra': datetime.date.today(), 'ma_hang': 'A', 'mau': 'Red', 'xuong': 1, 'to': 1, 'so_luong_tra': 10},
                'invalid_color': {'ngay_tra': datetime.date.today(), 'ma_hang': 'A', 'mau': 'Green', 'xuong': 1, 'to': 1, 'so_luong_tra': 10},
                'nonexistent_prod': {'ngay_tra': datetime.date.today(), 'ma_hang': 'INVALID_PROD', 'mau': 'Red', 'xuong': 1, 'to': 1, 'so_luong_tra': 10},
            }, 'exceptions-defects-detail'),
            ('samples', 'finishing1', reverse('api:exceptions-samples-list'), {
                'valid': {'ngay_lay': datetime.date.today(), 'ma_hang': 'A', 'mau': 'Red', 'nguoi_lay': 'Designer', 'so_luong_lay': 5},
                'invalid_color': {'ngay_lay': datetime.date.today(), 'ma_hang': 'A', 'mau': 'Green', 'nguoi_lay': 'Designer', 'so_luong_lay': 5},
                'nonexistent_prod': {'ngay_lay': datetime.date.today(), 'ma_hang': 'INVALID_PROD', 'mau': 'Red', 'nguoi_lay': 'Designer', 'so_luong_lay': 5},
            }, 'exceptions-samples-detail'),
        ]

        for name, account, list_url, payloads, detail_url_name in test_suites:
            token = self._get_token(account, 'password123')
            self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + token)

            # 1. Nonexistent product -> 400
            resp = self.client.post(list_url, payloads['nonexistent_prod'])
            self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST, f"{name}: Nonexistent product should return 400")
            self.assertIn('ma_hang', resp.data)

            # 2. Invalid color for existing product -> 400
            resp = self.client.post(list_url, payloads['invalid_color'])
            self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST, f"{name}: Invalid color should return 400")
            self.assertIn('mau', resp.data)

            # 3. Valid product and color -> 201
            resp = self.client.post(list_url, payloads['valid'])
            self.assertEqual(resp.status_code, status.HTTP_201_CREATED, f"{name}: Valid pair should return 201")
            created_id = resp.data['id']

            # 4. Worker self-PATCH -> 403; QUAN_LY PATCH with invalid color -> 400 (for stage reports; defects/samples -> 403)
            detail_endpoint = reverse(f'api:{detail_url_name}', args=[created_id])
            self.assertEqual(self.client.patch(detail_endpoint, {'mau': 'Green'}).status_code, status.HTTP_403_FORBIDDEN)
            self.assertEqual(self.client.delete(detail_endpoint).status_code, status.HTTP_403_FORBIDDEN)

            ql_token = self._get_token('quanly1', 'password123')
            self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + ql_token)
            resp_patch = self.client.patch(detail_endpoint, {'mau': 'Green'})
            if name in ('defects', 'samples'):
                self.assertEqual(resp_patch.status_code, status.HTTP_403_FORBIDDEN, f"{name}: exception ticket PATCH must stay 403")
            else:
                self.assertEqual(resp_patch.status_code, status.HTTP_400_BAD_REQUEST, f"{name}: PATCH invalid color should return 400")
                self.assertIn('mau', resp_patch.data)

    def test_numeric_bounds_validation(self):
        """
        Phase 4D-1 Task F:
        Verify numeric boundary validation:
        - Negative values rejected with 400
        - xuong=0 and to=0 rejected with 400 for process, kcs, defect
        - so_luong_tra=0 and so_luong_lay=0 rejected with 400
        """
        # Cut: negative cat_chinh
        cut_token = self._get_token('cut1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + cut_token)
        resp = self.client.post(reverse('api:reports-cut-list'), {
            'ngay_lam_viec': datetime.date.today(), 'ma_hang': 'A', 'mau': 'Red', 'cat_chinh': -10
        })
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('cat_chinh', resp.data)

        # Process: xuong=0 or to=0
        basic_token = self._get_token('basic1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + basic_token)
        resp = self.client.post(reverse('api:reports-process-list'), {
            'ngay_lam_viec': datetime.date.today(), 'xuong': 0, 'to': 1, 'ma_hang': 'A', 'mau': 'Red', 'nhan_btp': 10
        })
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('xuong', resp.data)

        resp = self.client.post(reverse('api:reports-process-list'), {
            'ngay_lam_viec': datetime.date.today(), 'xuong': 1, 'to': 0, 'ma_hang': 'A', 'mau': 'Red', 'nhan_btp': 10
        })
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('to', resp.data)

        # Kcs: xuong=0 or to=0
        kcs_token = self._get_token('kcs1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + kcs_token)
        resp = self.client.post(reverse('api:reports-kcs-list'), {
            'ngay_lam_viec': datetime.date.today(), 'xuong': 0, 'to': 1, 'ma_hang': 'A', 'mau': 'Red'
        })
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('xuong', resp.data)

        # Defect: so_luong_tra=0
        finishing_token = self._get_token('finishing1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + finishing_token)
        resp = self.client.post(reverse('api:exceptions-defects-list'), {
            'ngay_tra': datetime.date.today(), 'ma_hang': 'A', 'mau': 'Red', 'xuong': 1, 'to': 1, 'so_luong_tra': 0
        })
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('so_luong_tra', resp.data)

        # Sample: so_luong_lay=0
        resp = self.client.post(reverse('api:exceptions-samples-list'), {
            'ngay_lay': datetime.date.today(), 'ma_hang': 'A', 'mau': 'Red', 'nguoi_lay': 'Test', 'so_luong_lay': 0
        })
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('so_luong_lay', resp.data)

    def test_exception_authorization_matrix(self):
        """
        Phase 4D-1 Task H:
        Exception tickets authorization:
        - Creation: ONLY HOAN_THIEN allowed (201).
          QUAN_LY, PREMIUM, BASIC, NHA_CAT, KE_TOAN denied (403).
        - Receive: HOAN_THIEN, QUAN_LY, PREMIUM allowed (200).
          BASIC, NHA_CAT, KE_TOAN, KHO denied (403).
        """
        finishing_token = self._get_token('finishing1', 'password123')
        quanly_token = self._get_token('quanly1', 'password123')
        admin_token = self._get_token('admin1', 'password123')
        basic_token = self._get_token('basic1', 'password123')
        cut_token = self._get_token('cut1', 'password123')
        ketoan_token = self._get_token('ketoan1', 'password123')

        # 1. Creation tests
        defect_payload = {'ngay_tra': datetime.date.today(), 'ma_hang': 'A', 'mau': 'Red', 'xuong': 1, 'to': 1, 'so_luong_tra': 10}
        sample_payload = {'ngay_lay': datetime.date.today(), 'ma_hang': 'A', 'mau': 'Red', 'nguoi_lay': 'Designer', 'so_luong_lay': 5}

        # HOAN_THIEN can create -> 201
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + finishing_token)
        resp_def = self.client.post(reverse('api:exceptions-defects-list'), defect_payload)
        self.assertEqual(resp_def.status_code, status.HTTP_201_CREATED)
        defect_id = resp_def.data['id']

        resp_samp = self.client.post(reverse('api:exceptions-samples-list'), sample_payload)
        self.assertEqual(resp_samp.status_code, status.HTTP_201_CREATED)
        sample_id = resp_samp.data['id']

        # QUAN_LY denied creation -> 403
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + quanly_token)
        self.assertEqual(self.client.post(reverse('api:exceptions-defects-list'), defect_payload).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.post(reverse('api:exceptions-samples-list'), sample_payload).status_code, status.HTTP_403_FORBIDDEN)

        # PREMIUM denied creation -> 403
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + admin_token)
        self.assertEqual(self.client.post(reverse('api:exceptions-defects-list'), defect_payload).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.post(reverse('api:exceptions-samples-list'), sample_payload).status_code, status.HTTP_403_FORBIDDEN)

        # Other workers denied creation -> 403
        for t in [basic_token, cut_token, ketoan_token]:
            self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + t)
            self.assertEqual(self.client.post(reverse('api:exceptions-defects-list'), defect_payload).status_code, status.HTTP_403_FORBIDDEN)

        # 2. Receive tests
        defect_receive_url = reverse('api:exceptions-defects-receive', args=[defect_id])
        sample_receive_url = reverse('api:exceptions-samples-receive', args=[sample_id])

        # Denied roles
        for t in [basic_token, cut_token, ketoan_token]:
            self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + t)
            self.assertEqual(self.client.post(defect_receive_url, {'quantity': 1}).status_code, status.HTTP_403_FORBIDDEN)
            self.assertEqual(self.client.post(sample_receive_url, {'quantity': 1}).status_code, status.HTTP_403_FORBIDDEN)

        # QUAN_LY allowed receive -> 200
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + quanly_token)
        resp = self.client.post(defect_receive_url, {'quantity': 2, 'ghi_chu': 'QL receive'})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)

        # PREMIUM allowed receive -> 200
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + admin_token)
        resp = self.client.post(sample_receive_url, {'quantity': 1, 'ghi_chu': 'Admin receive'})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)

        # HOAN_THIEN allowed receive -> 200
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + finishing_token)
        resp = self.client.post(defect_receive_url, {'quantity': 1, 'ghi_chu': 'HT receive'})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)

    def test_exception_pending_filtering(self):
        """
        Phase 4D-1 Task G:
        Verify server-side pending filtering (?is_pending=true / false)
        for both DefectReturnReport and SampleTakeReport.
        """
        # Create completed and pending tickets
        d_completed = DefectReturnReport.objects.create(
            nguoi_nhap=self.finishing_user,
            ngay_tra=datetime.date.today(),
            ma_hang='A', mau='Red', xuong=1, to=1,
            so_luong_tra=10, so_luong_nhan_lai=10
        )
        d_pending = DefectReturnReport.objects.create(
            nguoi_nhap=self.finishing_user,
            ngay_tra=datetime.date.today(),
            ma_hang='A', mau='Red', xuong=1, to=1,
            so_luong_tra=10, so_luong_nhan_lai=4
        )

        s_completed = SampleTakeReport.objects.create(
            nguoi_nhap=self.finishing_user,
            ngay_lay=datetime.date.today(),
            ma_hang='A', mau='Red', nguoi_lay='Tester',
            so_luong_lay=8, so_luong_nhan_lai=8
        )
        s_pending = SampleTakeReport.objects.create(
            nguoi_nhap=self.finishing_user,
            ngay_lay=datetime.date.today(),
            ma_hang='A', mau='Red', nguoi_lay='Tester',
            so_luong_lay=8, so_luong_nhan_lai=2
        )

        finishing_token = self._get_token('finishing1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + finishing_token)

        # 1. Defect: is_pending=true
        resp = self.client.get(reverse('api:exceptions-defects-list') + '?is_pending=true')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        ids = [r['id'] for r in resp.data['results']]
        self.assertIn(d_pending.id, ids)
        self.assertNotIn(d_completed.id, ids)

        # Defect: is_pending=false
        resp = self.client.get(reverse('api:exceptions-defects-list') + '?is_pending=false')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        ids = [r['id'] for r in resp.data['results']]
        self.assertIn(d_completed.id, ids)
        self.assertNotIn(d_pending.id, ids)

        # 2. Sample: is_pending=true
        resp = self.client.get(reverse('api:exceptions-samples-list') + '?is_pending=true')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        ids = [r['id'] for r in resp.data['results']]
        self.assertIn(s_pending.id, ids)
        self.assertNotIn(s_completed.id, ids)

        # Sample: is_pending=false
        resp = self.client.get(reverse('api:exceptions-samples-list') + '?is_pending=false')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        ids = [r['id'] for r in resp.data['results']]
        self.assertIn(s_completed.id, ids)
        self.assertNotIn(s_pending.id, ids)

    def test_exception_atomic_receive_and_over_receive(self):
        """
        Phase 4D-1 Task I:
        Verify transaction atomicity and rejection of over-receiving:
        - If quantity > so_luong_treo: returns 400, no log created, count unchanged.
        - Valid receive increments count and creates log record.
        """
        report = DefectReturnReport.objects.create(
            nguoi_nhap=self.finishing_user,
            ngay_tra=datetime.date.today(),
            ma_hang='A', mau='Red', xuong=1, to=1,
            so_luong_tra=20, so_luong_nhan_lai=0
        )
        finishing_token = self._get_token('finishing1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + finishing_token)
        receive_url = reverse('api:exceptions-defects-receive', args=[report.id])

        # 1. Over-receive attempt
        resp = self.client.post(receive_url, {'quantity': 25})
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('vượt quá số lượng treo (20)', resp.data['error'])
        report.refresh_from_db()
        self.assertEqual(report.so_luong_nhan_lai, 0)
        self.assertEqual(report.receive_logs.count(), 0)

        # 2. Valid partial receive
        resp = self.client.post(receive_url, {'quantity': 8, 'ghi_chu': 'Dot 1'})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['so_luong_nhan_lai'], 8)
        self.assertEqual(resp.data['so_luong_treo'], 12)
        report.refresh_from_db()
        self.assertEqual(report.so_luong_nhan_lai, 8)
        self.assertEqual(report.receive_logs.count(), 1)
        log = report.receive_logs.first()
        self.assertEqual(log.so_luong, 8)
        self.assertEqual(log.nguoi_nhap_id, self.finishing_user.id)

        # 3. Second over-receive attempt (remaining is 12, requesting 13)
        resp = self.client.post(receive_url, {'quantity': 13})
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('vượt quá số lượng treo (12)', resp.data['error'])
        report.refresh_from_db()
        self.assertEqual(report.so_luong_nhan_lai, 8)
        self.assertEqual(report.receive_logs.count(), 1)

        # 4. Complete remaining
        resp = self.client.post(receive_url, {'quantity': 12, 'ghi_chu': 'Dot 2'})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['so_luong_nhan_lai'], 20)
        self.assertEqual(resp.data['so_luong_treo'], 0)
        report.refresh_from_db()
        self.assertEqual(report.so_luong_nhan_lai, 20)
        self.assertEqual(report.receive_logs.count(), 2)

        # 5. Receive on fully completed ticket -> 400
        resp = self.client.post(receive_url, {'quantity': 1})
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_cascade_config_endpoint(self):
        """
        Phase 4D-1 Task J:
        Verify GET /api/v1/working/config/cascade/
        returns unified product -> colors cascade mapping for React.
        """
        basic_token = self._get_token('basic1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + basic_token)
        url = reverse('api:config-cascade')
        resp = self.client.get(url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)

        self.assertIn('cascade', resp.data)
        self.assertIn('products', resp.data)

        cascade = resp.data['cascade']
        self.assertIn('A', cascade)
        self.assertIn('Red', cascade['A'])
        self.assertIn('Yellow', cascade['A'])
        self.assertIn('C', cascade)
        self.assertIn('Green', cascade['C'])

        products = resp.data['products']
        prod_names = [p['name'] for p in products]
        self.assertIn('A', prod_names)
        self.assertIn('C', prod_names)

    def test_end_date_same_day_and_invalid_date_400(self):
        CutReport.objects.create(
            ngay_lam_viec=datetime.date.today(),
            ma_hang="A",
            mau="Red",
            size="N/A",
            cat_chinh=15,
            nguoi_nhap=self.cut_user,
        )
        today_str = datetime.date.today().isoformat()
        admin_token = self._get_token('admin1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + admin_token)

        # Same-day end_date includes records created today
        cut_list = self.client.get(f"{reverse('api:reports-cut-list')}?start_date={today_str}&end_date={today_str}")
        self.assertEqual(cut_list.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(cut_list.data['count'], 1)

        dash_cut = self.client.get(f"{reverse('api:dashboard-cut')}?start_date={today_str}&end_date={today_str}")
        self.assertEqual(dash_cut.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(dash_cut.data), 1)

        # Invalid date format returns 400 instead of 500 or silent failure
        bad_list = self.client.get(f"{reverse('api:reports-cut-list')}?end_date=not-a-date")
        self.assertEqual(bad_list.status_code, status.HTTP_400_BAD_REQUEST)
        bad_dash = self.client.get(f"{reverse('api:dashboard-cut')}?start_date=bad-date")
        self.assertEqual(bad_dash.status_code, status.HTTP_400_BAD_REQUEST)

    def test_excel_export_apis_permissions_owner_isolation_and_filters(self):
        fin2 = AppUser.objects.create(account="fin2", password="pw", name="Fin 2", role="HOAN_THIEN", is_approved=True)
        kcs2 = AppUser.objects.create(account="kcs2", password="pw", name="KCS 2", role="KCS", is_approved=True)
        today = datetime.date.today()
        today_str = today.isoformat()

        CutReport.objects.create(ngay_lam_viec=today, ma_hang="A", mau="Red", size="N/A", cat_chinh=10, nguoi_nhap=self.cut_user)
        CutReport.objects.create(ngay_lam_viec=today, ma_hang="A", mau="Yellow", size="N/A", cat_chinh=20, nguoi_nhap=self.cut_user_2)

        ProcessReport.objects.create(ngay_lam_viec=today, xuong=1, to=1, ma_hang="A", mau="Red", size="N/A", nhan_btp=30, ra_chuyen=25, nguoi_nhap=self.basic_user)

        KcsReport.objects.create(ngay_lam_viec=today, xuong=1, to=1, ma_hang="A", mau="Red", size="N/A", qua_tay=5, nguoi_nhap=self.kcs_user)
        KcsReport.objects.create(ngay_lam_viec=today, xuong=1, to=2, ma_hang="A", mau="Yellow", size="N/A", qua_tay=8, nguoi_nhap=kcs2)

        FinishingReport.objects.create(ngay_lam_viec=today, ma_hang="A", mau="Red", size="N/A", the_bai=12, nguoi_nhap=self.finishing_user)
        FinishingReport.objects.create(ngay_lam_viec=today, ma_hang="A", mau="Yellow", size="N/A", the_bai=24, nguoi_nhap=fin2)

        export_urls = {
            'tracking': reverse('api:export-tracking-excel'),
            'cut': reverse('api:export-cut-excel'),
            'process': reverse('api:export-process-excel'),
            'kcs': reverse('api:export-kcs-excel'),
            'finishing': reverse('api:export-finishing-excel'),
        }

        # Unauthenticated rejected (401)
        self.client.credentials()
        for url in export_urls.values():
            self.assertEqual(self.client.get(url).status_code, status.HTTP_401_UNAUTHORIZED)

        # KHO rejected on all 5 (403); BASIC rejected on all 5 (403)
        for denied_acct in ['kho1', 'basic1']:
            tok = self._get_token(denied_acct, 'password123')
            self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + tok)
            for url in export_urls.values():
                self.assertEqual(self.client.get(url).status_code, status.HTTP_403_FORBIDDEN)

        # Cut worker: 200 on exports/cut/ with only own rows; 403 on others
        cut_tok = self._get_token('cut1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + cut_tok)
        self.assertEqual(self.client.get(export_urls['tracking']).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get(export_urls['process']).status_code, status.HTTP_403_FORBIDDEN)
        cut_xlsx = self.client.get(export_urls['cut'])
        self.assertEqual(cut_xlsx.status_code, status.HTTP_200_OK)
        self.assertEqual(cut_xlsx['Content-Type'], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        ws_cut = openpyxl.load_workbook(io.BytesIO(cut_xlsx.content)).active
        self.assertEqual([ws_cut.cell(r, 1).value for r in range(3, ws_cut.max_row + 1)], [self.cut_user.name])

        # KCS worker: 200 on exports/kcs/ with only own rows; 403 on others
        kcs_tok = self._get_token('kcs1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + kcs_tok)
        self.assertEqual(self.client.get(export_urls['cut']).status_code, status.HTTP_403_FORBIDDEN)
        kcs_xlsx = self.client.get(export_urls['kcs'])
        self.assertEqual(kcs_xlsx.status_code, status.HTTP_200_OK)
        ws_kcs = openpyxl.load_workbook(io.BytesIO(kcs_xlsx.content)).active
        self.assertEqual([ws_kcs.cell(r, 1).value for r in range(3, ws_kcs.max_row + 1)], [self.kcs_user.name])

        # Finishing worker: 200 on exports/finishing/ with only own rows; 403 on others
        fin_tok = self._get_token('finishing1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + fin_tok)
        self.assertEqual(self.client.get(export_urls['kcs']).status_code, status.HTTP_403_FORBIDDEN)
        fin_xlsx = self.client.get(export_urls['finishing'])
        self.assertEqual(fin_xlsx.status_code, status.HTTP_200_OK)
        ws_fin = openpyxl.load_workbook(io.BytesIO(fin_xlsx.content)).active
        self.assertEqual([ws_fin.cell(r, 1).value for r in range(3, ws_fin.max_row + 1)], [self.finishing_user.name])

        # PREMIUM / QUAN_LY / KE_TOAN can export all 5 endpoints & see all owners
        for viewer_acct in ['admin1', 'quanly1', 'ketoan1']:
            tok = self._get_token(viewer_acct, 'password123')
            self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + tok)
            for name, url in export_urls.items():
                r = self.client.get(f"{url}?ma_hang=A&start_date={today_str}&end_date={today_str}" if name != 'tracking' else f"{url}?ma_hang=A")
                self.assertEqual(r.status_code, status.HTTP_200_OK)
                self.assertEqual(r['Content-Type'], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
                wb = openpyxl.load_workbook(io.BytesIO(r.content))
                self.assertGreaterEqual(wb.active.max_row, 3)

        # Invalid date query param returns 400 on stage exports
        self.assertEqual(self.client.get(f"{export_urls['cut']}?start_date=invalid").status_code, status.HTTP_400_BAD_REQUEST)

    def test_exception_receive_edge_validation_and_patch_floor(self):
        ht_token = self._get_token('finishing1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + ht_token)

        ticket = DefectReturnReport.objects.create(
            ngay_tra=datetime.date.today(),
            ma_hang="A",
            mau="Red",
            xuong=1,
            to=2,
            so_luong_tra=10,
            so_luong_nhan_lai=0,
            nguoi_nhap=self.finishing_user,
        )
        receive_url = reverse('api:exceptions-defects-receive', args=[ticket.id])
        detail_url = reverse('api:exceptions-defects-detail', args=[ticket.id])

        # Reject bool and non-integer float
        self.assertEqual(self.client.post(receive_url, {'quantity': True}, format='json').status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(self.client.post(receive_url, {'quantity': 1.5}, format='json').status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(self.client.post(receive_url, {'quantity': 2, 'ngay_nhan': 'bad-date'}, format='json').status_code, status.HTTP_400_BAD_REQUEST)

        # Allow ghi_chu: null safely
        ok_resp = self.client.post(receive_url, {'quantity': 4, 'ghi_chu': None}, format='json')
        self.assertEqual(ok_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(ok_resp.data['so_luong_nhan_lai'], 4)

        # API PATCH/DELETE on exception tickets is blocked (403) for both HOAN_THIEN and QUAN_LY/PREMIUM
        self.assertEqual(self.client.patch(detail_url, {'so_luong_tra': 3}, format='json').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.delete(detail_url).status_code, status.HTTP_403_FORBIDDEN)

        # Serializer itself still rejects lowering so_luong_tra below so_luong_nhan_lai (4)
        ticket.refresh_from_db()
        from Working.api.serializers import DefectReturnReportSerializer
        ser = DefectReturnReportSerializer(instance=ticket, data={'so_luong_tra': 3}, partial=True)
        self.assertFalse(ser.is_valid())
        self.assertIn('so_luong_tra', ser.errors)

    def test_workers_cannot_edit_or_delete_own_stage_reports(self):
        """BASIC, KCS, HOAN_THIEN, NHA_CAT get 403 on PUT/PATCH/DELETE of own reports; QUAN_LY & PREMIUM succeed."""
        cases = [
            ('cut1', reverse('api:reports-cut-list'), 'reports-cut-detail',
             {'ngay_lam_viec': datetime.date.today(), 'ma_hang': 'A', 'mau': 'Red', 'cat_chinh': 10}, {'cat_chinh': 20}),
            ('basic1', reverse('api:reports-process-list'), 'reports-process-detail',
             {'ngay_lam_viec': datetime.date.today(), 'xuong': 1, 'to': 1, 'size': 'N/A', 'ma_hang': 'A', 'mau': 'Red', 'nhan_btp': 10}, {'nhan_btp': 20}),
            ('kcs1', reverse('api:reports-kcs-list'), 'reports-kcs-detail',
             {'ngay_lam_viec': datetime.date.today(), 'xuong': 1, 'to': 1, 'ma_hang': 'A', 'mau': 'Red', 'qua_tay': 10, 'dat': 10}, {'qua_tay': 20}),
            ('finishing1', reverse('api:reports-finishing-list'), 'reports-finishing-detail',
             {'ngay_lam_viec': datetime.date.today(), 'ma_hang': 'A', 'mau': 'Red', 'the_bai': 10}, {'the_bai': 20}),
        ]
        ql_tok = self._get_token('quanly1', 'password123')
        adm_tok = self._get_token('admin1', 'password123')

        for acct, list_url, detail_name, payload, patch_data in cases:
            w_tok = self._get_token(acct, 'password123')
            self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + w_tok)
            create_resp = self.client.post(list_url, payload)
            self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
            detail_url = reverse(f'api:{detail_name}', args=[create_resp.data['id']])

            self.assertEqual(self.client.patch(detail_url, patch_data).status_code, status.HTTP_403_FORBIDDEN)
            self.assertEqual(self.client.delete(detail_url).status_code, status.HTTP_403_FORBIDDEN)

            self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + ql_tok)
            self.assertEqual(self.client.patch(detail_url, patch_data).status_code, status.HTTP_200_OK)

            self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + adm_tok)
            self.assertEqual(self.client.delete(detail_url).status_code, status.HTTP_204_NO_CONTENT)

    def test_cascade_config_query_count(self):
        basic_token = self._get_token('basic1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + basic_token)
        url = reverse('api:config-cascade')
        # 1 auth user query + 1 Product query + 1 ProductColor prefetch query = 3 queries
        with self.assertNumQueries(3):
            resp = self.client.get(url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)

    def test_excel_style_multi_select_and_cascade_filter_options(self):
        today = datetime.date.today()
        CutReport.objects.create(ngay_lam_viec=today, ma_hang="A", mau="Red", size="N/A", cat_chinh=10, nguoi_nhap=self.cut_user)
        CutReport.objects.create(ngay_lam_viec=today, ma_hang="C", mau="Green", size="N/A", cat_chinh=25, nguoi_nhap=self.cut_user_2)

        ProcessReport.objects.create(ngay_lam_viec=today, xuong=1, to=2, ma_hang="A", mau="Red", size="N/A", nhan_btp=40, nguoi_nhap=self.basic_user)
        ProcessReport.objects.create(ngay_lam_viec=today, xuong=3, to=4, ma_hang="C", mau="Green", size="N/A", nhan_btp=60, nguoi_nhap=self.basic_user_2)

        KcsReport.objects.create(ngay_lam_viec=today, xuong=1, to=1, ma_hang="A", mau="Yellow", size="N/A", qua_tay=15, nguoi_nhap=self.kcs_user)
        FinishingReport.objects.create(ngay_lam_viec=today, ma_hang="C", mau="Green", size="N/A", the_bai=18, nguoi_nhap=self.finishing_user)

        admin_tok = self._get_token('admin1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + admin_tok)

        # 1. Multi-select __in on CutReportViewSet + nguoi_nhap_name
        cut_multi = self.client.get(reverse('api:reports-cut-list') + "?ma_hang=A&ma_hang=C")
        self.assertEqual(cut_multi.status_code, status.HTTP_200_OK)
        self.assertEqual(cut_multi.data['count'], 2)

        cut_owner = self.client.get(reverse('api:reports-cut-list') + f"?nguoi_nhap_name={self.cut_user.name}")
        self.assertEqual(cut_owner.status_code, status.HTTP_200_OK)
        self.assertEqual(cut_owner.data['count'], 1)

        # 2. Multi-select xuong/to on ProcessReportViewSet & DashboardProcessAPIView
        proc_multi = self.client.get(reverse('api:reports-process-list') + "?xuong=1&xuong=3")
        self.assertEqual(proc_multi.status_code, status.HTTP_200_OK)
        self.assertEqual(proc_multi.data['count'], 2)

        proc_dash = self.client.get(reverse('api:dashboard-process') + f"?xuong=3&to=4&nguoi_nhap_name={self.basic_user_2.name}")
        self.assertEqual(proc_dash.status_code, status.HTTP_200_OK)
        self.assertEqual(len(proc_dash.data), 1)
        self.assertEqual(proc_dash.data[0]['total_nhan_btp'], 60)

        # 3. Export Excel forwards multi-select xuong/nguoi_nhap_name
        proc_xlsx = self.client.get(reverse('api:export-process-excel') + "?xuong=3&to=4")
        self.assertEqual(proc_xlsx.status_code, status.HTTP_200_OK)
        ws_proc = openpyxl.load_workbook(io.BytesIO(proc_xlsx.content)).active
        self.assertEqual([ws_proc.cell(r, 1).value for r in range(3, ws_proc.max_row + 1)], [self.basic_user_2.name])

        # 4. Cascading filter-options on Cut & Process & Tracking
        cut_opts = self.client.get(reverse('api:reports-cut-filter-options') + "?ma_hang=C")
        self.assertEqual(cut_opts.status_code, status.HTTP_200_OK)
        cols = cut_opts.data['columns']
        self.assertEqual(cols['mau']['options'], ['Green'])
        self.assertEqual(cols['nguoi_nhap_name']['options'], [self.cut_user_2.name])
        self.assertIn('A', cols['ma_hang']['options'])
        self.assertIn('C', cols['ma_hang']['options'])

        proc_opts = self.client.get(reverse('api:reports-process-filter-options') + "?xuong=1")
        self.assertEqual(proc_opts.status_code, status.HTTP_200_OK)
        self.assertEqual(proc_opts.data['columns']['to']['options'], ['2'])
        self.assertEqual(proc_opts.data['columns']['xuong']['options'], ['1', '3'])

        track_opts = self.client.get(reverse('api:dashboard-tracking-filter-options') + "?ma_hang=A")
        self.assertEqual(track_opts.status_code, status.HTTP_200_OK)
        self.assertEqual(track_opts.data['columns']['mau']['options'], ['Red', 'Yellow'])
        self.assertEqual(track_opts.data['columns']['ma_hang']['options'], ['A', 'C'])

        # 5. Role restrictions & worker isolation on filter-options
        cut_tok = self._get_token('cut1', 'password123')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + cut_tok)
        self.assertEqual(self.client.get(reverse('api:dashboard-tracking-filter-options')).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get(reverse('api:reports-process-filter-options')).status_code, status.HTTP_403_FORBIDDEN)
        own_cut_opts = self.client.get(reverse('api:reports-cut-filter-options'))
        self.assertEqual(own_cut_opts.status_code, status.HTTP_200_OK)
        self.assertEqual(own_cut_opts.data['columns']['ma_hang']['options'], ['A'])




