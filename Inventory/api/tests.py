from rest_framework.test import APITestCase
from rest_framework import status
from django.urls import reverse
from Working.models import AppUser
from Inventory.models import MaterialReceipt, MaterialIssue

class InventoryAPITests(APITestCase):
    
    def setUp(self):
        # Create users with different roles
        self.kho_user = AppUser.objects.create(name="Kho", account="kho1", password="pw", role="KHO", is_approved=True)
        self.manager_user = AppUser.objects.create(name="Manager", account="mgr1", password="pw", role="QUAN_LY", is_approved=True)
        self.accountant_user = AppUser.objects.create(name="Accountant", account="ketoan1", password="pw", role="KE_TOAN", is_approved=True)
        self.premium_user = AppUser.objects.create(name="Premium", account="prem1", password="pw", role="PREMIUM", is_approved=True)
        self.basic_user = AppUser.objects.create(name="Basic", account="basic1", password="pw", role="BASIC", is_approved=True)
        
        # Authenticate with manager to get token
        login_resp = self.client.post(reverse('api:token_obtain_pair'), {"account": "mgr1", "password": "pw"})
        self.manager_token = login_resp.data['access']
        
        login_resp2 = self.client.post(reverse('api:token_obtain_pair'), {"account": "kho1", "password": "pw"})
        self.kho_token = login_resp2.data['access']
        
        login_resp3 = self.client.post(reverse('api:token_obtain_pair'), {"account": "basic1", "password": "pw"})
        self.basic_token = login_resp3.data['access']

        login_resp4 = self.client.post(reverse('api:token_obtain_pair'), {"account": "ketoan1", "password": "pw"})
        self.ketoan_token = login_resp4.data['access']

        login_resp5 = self.client.post(reverse('api:token_obtain_pair'), {"account": "prem1", "password": "pw"})
        self.premium_token = login_resp5.data['access']

        # URLs
        self.receipts_url = reverse('api:inventory_api:receipts-list')
        self.issues_url = reverse('api:inventory_api:issues-list')
        self.summary_url = reverse('api:inventory_api:summary')

        # Dummy data
        self.receipt = MaterialReceipt.objects.create(
            ma_hang="A1", mau="Đỏ", ten_vat_tu="Vải A", so_luong_kien=10, so_luong=100, don_vi="m", nguoi_nhap=self.kho_user
        )

    def test_unauthorized_access(self):
        # Basic user should not access inventory
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + self.basic_token)
        response = self.client.get(self.receipts_url)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        
    def test_kho_can_read_and_create(self):
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + self.kho_token)
        
        # Can read
        response = self.client.get(self.receipts_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Can create (nguoi_nhap auto set)
        data = {
            "ma_hang": "B1", "mau": "Xanh", "ten_vat_tu": "Vải B", 
            "so_luong_kien": 5, "so_luong": 50, "don_vi": "m"
        }
        response2 = self.client.post(self.receipts_url, data)
        self.assertEqual(response2.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response2.data['nguoi_nhap']['id'], self.kho_user.id)

    def test_kho_cannot_update_or_delete(self):
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + self.kho_token)
        url = reverse('api:inventory_api:receipts-detail', args=[self.receipt.id])
        
        # Cannot delete
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        
        # Cannot update
        response2 = self.client.patch(url, {"so_luong": 90})
        self.assertEqual(response2.status_code, status.HTTP_403_FORBIDDEN)

    def test_manager_can_update_and_delete(self):
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + self.manager_token)
        url = reverse('api:inventory_api:receipts-detail', args=[self.receipt.id])
        
        # Can update
        response = self.client.patch(url, {"so_luong": 90})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['so_luong'], 90)
        
        # Can delete
        response2 = self.client.delete(url)
        self.assertEqual(response2.status_code, status.HTTP_204_NO_CONTENT)

    def test_summary_endpoint(self):
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + self.kho_token)
        response = self.client.get(self.summary_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(isinstance(response.data, list))
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]['nhap_so_luong'], 100)

    def test_issue_creation(self):
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + self.kho_token)
        data = {
            "receipt": self.receipt.id,
            "ma_hang": "A1", "mau": "Đỏ", "ten_vat_tu": "Vải A",
            "so_luong_kien": 2, "so_luong": 20, "don_vi": "m",
            "nguoi_nhan": "Anh B"
        }
        response = self.client.post(self.issues_url, data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        
        # Check summary reflects the issue
        summary_resp = self.client.get(self.summary_url)
        self.assertEqual(summary_resp.data[0]['xuat_so_luong'], 20)
        self.assertEqual(summary_resp.data[0]['con_lai_so_luong'], 80)

    def test_unauthenticated_request(self):
        response = self.client.get(self.receipts_url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        
    def test_invalid_jwt(self):
        self.client.credentials(HTTP_AUTHORIZATION='Bearer invalidtoken')
        response = self.client.get(self.receipts_url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        
    def test_inactive_user(self):
        self.kho_user.is_approved = False
        self.kho_user.save()
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + self.kho_token)
        response = self.client.get(self.receipts_url)
        self.assertIn(response.status_code, [status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN])
        self.kho_user.is_approved = True
        self.kho_user.save()

    def test_serializer_validation_chiec(self):
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + self.kho_token)
        # float amount with don_vi = 'chiếc' should fail
        data = {
            "ma_hang": "C1", "mau": "Vàng", "ten_vat_tu": "Áo", 
            "so_luong_kien": 0, "so_luong": 10.5, "don_vi": "chiếc"
        }
        response = self.client.post(self.receipts_url, data)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('so_luong', response.data)
        
        # integer amount with don_vi = 'chiếc' should succeed
        data["so_luong"] = 10.0
        response2 = self.client.post(self.receipts_url, data)
        self.assertEqual(response2.status_code, status.HTTP_201_CREATED)

    def test_pagination(self):
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + self.kho_token)
        for i in range(25):
            MaterialReceipt.objects.create(
                ma_hang=f"T{i}", mau="Đỏ", ten_vat_tu="Vải", so_luong_kien=1, so_luong=10, don_vi="m", nguoi_nhap=self.kho_user
            )
        response = self.client.get(self.receipts_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        # If DRF defaults to pagination, there will be 'count' in data
        # Let's just check if it's paginated or a list
        if isinstance(response.data, dict) and 'results' in response.data:
            self.assertIn('count', response.data)
            self.assertIn('next', response.data)
            self.assertIn('results', response.data)
        
    def test_filtering_summary(self):
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + self.kho_token)
        response = self.client.get(self.summary_url + "?ma_hang=A1")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        
        response2 = self.client.get(self.summary_url + "?ma_hang=XYZ")
        self.assertEqual(response2.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response2.data), 0)

    def test_query_performance(self):
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + self.kho_token)
        # Auth lookup + count + paginated select_related query = 3 queries max
        with self.assertNumQueries(3):
            response = self.client.get(self.receipts_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_receipts_and_issues_filtering(self):
        import datetime
        MaterialReceipt.objects.create(
            ngay_nhap=datetime.date(2026, 5, 1),
            ma_hang="B2", mau="Xanh", ten_vat_tu="Chỉ may",
            so_luong_kien=2, so_luong=20, don_vi="chiếc", nguoi_nhap=self.kho_user
        )
        MaterialIssue.objects.create(
            ngay_xuat=datetime.date(2026, 5, 2),
            ma_hang="B2", mau="Xanh", ten_vat_tu="Chỉ may",
            so_luong_kien=1, so_luong=5, don_vi="chiếc", nguoi_nhan="Tổ 1", nguoi_xuat=self.kho_user
        )

        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + self.kho_token)

        # Filter receipts by ma_hang and date range
        resp_r = self.client.get(self.receipts_url + "?ma_hang=B2&start_date=2026-05-01&end_date=2026-05-01")
        self.assertEqual(resp_r.status_code, status.HTTP_200_OK)
        r_items = resp_r.data['results'] if 'results' in resp_r.data else resp_r.data
        self.assertEqual(len(r_items), 1)
        self.assertEqual(r_items[0]['ten_vat_tu'], "Chỉ may")

        # Filter issues by search (nguoi_nhan) and date range
        resp_i = self.client.get(self.issues_url + "?search=Tổ 1&start_date=2026-05-02&end_date=2026-05-02")
        self.assertEqual(resp_i.status_code, status.HTTP_200_OK)
        i_items = resp_i.data['results'] if 'results' in resp_i.data else resp_i.data
        self.assertEqual(len(i_items), 1)
        self.assertEqual(i_items[0]['nguoi_nhan'], "Tổ 1")

    def test_patch_validation_fallback_on_chiec_and_non_positive(self):
        receipt_chiec = MaterialReceipt.objects.create(
            ma_hang="D1", mau="Trắng", ten_vat_tu="Khuy",
            so_luong_kien=1, so_luong=10.5, don_vi="m", nguoi_nhap=self.kho_user
        )
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + self.manager_token)
        url = reverse('api:inventory_api:receipts-detail', args=[receipt_chiec.id])

        # Changing don_vi to 'chiếc' while existing so_luong is 10.5 should fail (400)
        resp1 = self.client.patch(url, {"don_vi": "chiếc"})
        self.assertEqual(resp1.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('so_luong', resp1.data)

        # Updating so_luong <= 0 should fail (400)
        resp2 = self.client.patch(url, {"so_luong": 0})
        self.assertEqual(resp2.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('so_luong', resp2.data)

        # Valid update
        resp3 = self.client.patch(url, {"don_vi": "chiếc", "so_luong": 12})
        self.assertEqual(resp3.status_code, status.HTTP_200_OK)
        # Updating only ten_vat_tu with float still rejected if don_vi=='chiếc'
        resp4 = self.client.patch(url, {"so_luong": 12.5})
        self.assertEqual(resp4.status_code, status.HTTP_400_BAD_REQUEST)

    def test_inventory_role_parity_and_non_finite_and_delete_post_only(self):
        detail_url = reverse('api:inventory_api:receipts-detail', args=[self.receipt.id])
        payload = {
            "ma_hang": "E1", "mau": "Đen", "ten_vat_tu": "Chỉ",
            "so_luong_kien": 1, "so_luong": 10, "don_vi": "m",
        }

        # KE_TOAN: GET + PATCH allowed, POST + DELETE forbidden (403)
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + self.ketoan_token)
        self.assertEqual(self.client.get(self.receipts_url).status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.patch(detail_url, {"so_luong": 88}).status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.post(self.receipts_url, payload).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.delete(detail_url).status_code, status.HTTP_403_FORBIDDEN)

        # PREMIUM: GET + PATCH + DELETE allowed, POST forbidden (403)
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + self.premium_token)
        self.assertEqual(self.client.get(self.receipts_url).status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.patch(detail_url, {"so_luong": 77}).status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.post(self.receipts_url, payload).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.delete(detail_url).status_code, status.HTTP_204_NO_CONTENT)

        # KHO: NaN / Inf rejected (400)
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + self.kho_token)
        for bad_val in [float('nan'), float('inf'), 'nan', 'inf']:
            bad_resp = self.client.post(
                self.receipts_url,
                {**payload, "so_luong": bad_val},
                format='json' if isinstance(bad_val, str) else None,
            )
            self.assertEqual(bad_resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_excel_style_multi_select_and_cascade_filter_options(self):
        import datetime
        MaterialReceipt.objects.create(
            ngay_nhap=datetime.date(2026, 6, 1),
            ma_hang="B2", mau="Xanh", ten_vat_tu="Chỉ may",
            so_luong_kien=2, so_luong=20, don_vi="chiếc", nguoi_nhap=self.manager_user,
        )
        MaterialIssue.objects.create(
            ngay_xuat=datetime.date(2026, 6, 2),
            ma_hang="A1", mau="Đỏ", ten_vat_tu="Vải A",
            so_luong_kien=1, so_luong=10, don_vi="m", nguoi_nhan="Tổ 1", nguoi_xuat=self.kho_user,
        )
        MaterialIssue.objects.create(
            ngay_xuat=datetime.date(2026, 6, 2),
            ma_hang="B2", mau="Xanh", ten_vat_tu="Chỉ may",
            so_luong_kien=1, so_luong=5, don_vi="chiếc", nguoi_nhan="Tổ 2", nguoi_xuat=self.manager_user,
        )

        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + self.kho_token)

        # 1. Multi-select __in on receipts, issues, summary
        rec_multi = self.client.get(self.receipts_url + "?ma_hang=A1&ma_hang=B2")
        self.assertEqual(rec_multi.status_code, status.HTTP_200_OK)
        self.assertEqual(rec_multi.data['count'], 2)

        rec_owner = self.client.get(self.receipts_url + "?nguoi_nhap_name=Manager")
        self.assertEqual(rec_owner.status_code, status.HTTP_200_OK)
        self.assertEqual(rec_owner.data['count'], 1)

        iss_multi = self.client.get(self.issues_url + "?nguoi_nhan=Tổ 1&nguoi_xuat_name=Kho")
        self.assertEqual(iss_multi.status_code, status.HTTP_200_OK)
        self.assertEqual(iss_multi.data['count'], 1)

        sum_multi = self.client.get(self.summary_url + "?ma_hang=A1&ma_hang=B2")
        self.assertEqual(sum_multi.status_code, status.HTTP_200_OK)
        self.assertEqual(len(sum_multi.data), 2)

        # 2. Cascading filter-options on receipts, issues, summary
        rec_opts = self.client.get(reverse('api:inventory_api:receipts-filter-options') + "?ma_hang=B2")
        self.assertEqual(rec_opts.status_code, status.HTTP_200_OK)
        self.assertEqual(rec_opts.data['columns']['mau']['options'], ['Xanh'])
        self.assertEqual(rec_opts.data['columns']['nguoi_nhap_name']['options'], ['Manager'])
        self.assertIn('A1', rec_opts.data['columns']['ma_hang']['options'])

        iss_opts = self.client.get(reverse('api:inventory_api:issues-filter-options') + "?nguoi_nhan=Tổ 2")
        self.assertEqual(iss_opts.status_code, status.HTTP_200_OK)
        self.assertEqual(iss_opts.data['columns']['nguoi_xuat_name']['options'], ['Manager'])
        self.assertIn('Tổ 1', iss_opts.data['columns']['nguoi_nhan']['options'])

        sum_opts = self.client.get(reverse('api:inventory_api:summary-filter-options') + "?don_vi=chiếc")
        self.assertEqual(sum_opts.status_code, status.HTTP_200_OK)
        self.assertEqual(sum_opts.data['columns']['ma_hang']['options'], ['B2'])
        self.assertIn('m', sum_opts.data['columns']['don_vi']['options'])

        # 3. Role restrictions (BASIC forbidden -> 403)
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + self.basic_token)
        for ep in [
            reverse('api:inventory_api:receipts-filter-options'),
            reverse('api:inventory_api:issues-filter-options'),
            reverse('api:inventory_api:summary-filter-options'),
        ]:
            self.assertEqual(self.client.get(ep).status_code, status.HTTP_403_FORBIDDEN)
