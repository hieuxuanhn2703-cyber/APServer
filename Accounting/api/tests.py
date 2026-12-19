from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient
from rest_framework import status
from Working.models import AppUser, Product, ProductColor
from Accounting.models import ProductPrice, ExportReport, PaymentReport
import datetime
import io
import openpyxl

class AccountingAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        
        self.manager = AppUser.objects.create(
            account='manager1', name='Manager', password='testpassword', role='QUAN_LY', is_approved=True
        )
        self.accountant = AppUser.objects.create(
            account='acc1', name='Accountant', password='testpassword', role='KE_TOAN', is_approved=True
        )
        self.premium = AppUser.objects.create(
            account='prem1', name='Premium', password='testpassword', role='PREMIUM', is_approved=True
        )
        self.kho = AppUser.objects.create(
            account='kho1', name='Kho', password='testpassword', role='KHO', is_approved=True
        )
        self.worker = AppUser.objects.create(
            account='worker1', name='Worker', password='testpassword', role='BASIC', is_approved=True
        )

        # Create basic data
        self.product = Product.objects.create(name='Ao-Polo')
        self.color = ProductColor.objects.create(product=self.product, name='Xanh', quantity=100)
        
        self.price = ProductPrice.objects.create(
            product_color=self.color, don_gia=50000, gia_cm=10000, updated_by=self.manager
        )
        
        self.export = ExportReport.objects.create(
            ma_hang='Ao-Polo', mau='Xanh', so_luong_xuat=10, don_gia=50000, 
            thanh_tien=500000, nguoi_nhap=self.manager
        )
        
        self.payment = PaymentReport.objects.create(
            product_color=self.color, so_tien=200000, nguoi_nhap=self.manager
        )

    def test_authentication_required(self):
        # Unauthenticated access should be denied
        response = self.client.get('/api/v1/accounting/prices/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        
        response = self.client.get('/api/v1/accounting/exports/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_permission_read_prices(self):
        # Only KE_TOAN and PREMIUM can read/write accounting endpoints (incl. prices)
        for denied_user in [self.worker, self.manager, self.kho]:
            self.client.force_authenticate(user=denied_user)
            for ep in [
                '/api/v1/accounting/prices/',
                '/api/v1/accounting/exports/',
                '/api/v1/accounting/payments/',
                '/api/v1/accounting/team-revenue/',
            ]:
                resp = self.client.get(ep)
                self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN, f"Expected 403 for {denied_user.role} on {ep}")

        for allowed_user in [self.accountant, self.premium]:
            self.client.force_authenticate(user=allowed_user)
            response = self.client.get('/api/v1/accounting/prices/')
            self.assertEqual(response.status_code, status.HTTP_200_OK)
            items = response.data['results'] if 'results' in response.data else response.data
            self.assertEqual(len(items), 1)

    def test_permission_write_exports(self):
        # Only accounting/manager can access exports
        self.client.force_authenticate(user=self.worker)
        response = self.client.get('/api/v1/accounting/exports/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        
        self.client.force_authenticate(user=self.accountant)
        response = self.client.get('/api/v1/accounting/exports/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        if 'results' in response.data:
            self.assertEqual(len(response.data['results']), 1)
        else:
            self.assertEqual(len(response.data), 1)

    def test_create_export_report(self):
        self.client.force_authenticate(user=self.accountant)
        data = {
            'ngay_xuat': str(datetime.date.today()),
            'ma_hang': 'Ao-Polo',
            'mau': 'Xanh',
            'so_luong_xuat': 20,
            'don_gia': 50000
        }
        response = self.client.post('/api/v1/accounting/exports/', data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['thanh_tien'], 1000000)
        self.assertEqual(response.data['nguoi_nhap_name'], 'Accountant')

    def test_accounting_dashboard(self):
        # QUAN_LY must be denied (403) matching legacy Accounting/views.py
        self.client.force_authenticate(user=self.manager)
        denied_resp = self.client.get('/api/v1/accounting/dashboard/')
        self.assertEqual(denied_resp.status_code, status.HTTP_403_FORBIDDEN)

        # PREMIUM is allowed (200)
        self.client.force_authenticate(user=self.premium)
        prem_resp = self.client.get('/api/v1/accounting/dashboard/')
        self.assertEqual(prem_resp.status_code, status.HTTP_200_OK)

        # KE_TOAN is allowed (200)
        self.client.force_authenticate(user=self.accountant)
        response = self.client.get('/api/v1/accounting/dashboard/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Check if the structure is correct
        self.assertIn('rows', response.data)
        self.assertIn('kpi', response.data)
        self.assertIn('payments_by_pc', response.data)
        
        # Validate data aggregation
        rows = response.data['rows']
        self.assertEqual(len(rows), 1)
        row = rows[0]
        self.assertEqual(row['ma_hang'], 'Ao-Polo')
        self.assertEqual(row['tong_so_luong'], 100)
        self.assertEqual(row['da_xuat'], 10)
        self.assertEqual(row['tien_da_thanh_toan'], 200000)

    def test_team_revenue(self):
        self.client.force_authenticate(user=self.accountant)
        response = self.client.get('/api/v1/accounting/team-revenue/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify structure
        self.assertIn('daily_team_groups', response.data)
        self.assertIn('team_summary_list', response.data)
        self.assertIn('date_summary_list', response.data)
        self.assertIn('kpi_tong_tien', response.data)

    def test_payment_create_and_delete(self):
        self.client.force_authenticate(user=self.accountant)
        
        # 1. Create a payment
        pay_data = {
            'ngay_thanh_toan': str(datetime.date.today()),
            'product_color': self.color.id,
            'so_tien': 150000,
            'ghi_chu': 'Dot 2 test'
        }
        create_resp = self.client.post('/api/v1/accounting/payments/', pay_data)
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        new_pay_id = create_resp.data['id']
        self.assertEqual(create_resp.data['so_tien'], 150000)
        self.assertEqual(create_resp.data['product_name'], 'Ao-Polo')
        
        # 2. Verify dashboard reflects updated paid amount (200000 + 150000 = 350000)
        dash_resp = self.client.get('/api/v1/accounting/dashboard/')
        self.assertEqual(dash_resp.status_code, status.HTTP_200_OK)
        row = dash_resp.data['rows'][0]
        self.assertEqual(row['tien_da_thanh_toan'], 350000)
        
        # 3. Delete the newly created payment
        del_resp = self.client.delete(f'/api/v1/accounting/payments/{new_pay_id}/')
        self.assertEqual(del_resp.status_code, status.HTTP_204_NO_CONTENT)
        
        # 4. Verify dashboard returns to previous state (200000)
        dash_resp2 = self.client.get('/api/v1/accounting/dashboard/')
        self.assertEqual(dash_resp2.status_code, status.HTTP_200_OK)
        row2 = dash_resp2.data['rows'][0]
        self.assertEqual(row2['tien_da_thanh_toan'], 200000)

    def test_payment_permissions(self):
        # Worker cannot create or delete payments (HTTP 403)
        self.client.force_authenticate(user=self.worker)
        
        pay_data = {
            'ngay_thanh_toan': str(datetime.date.today()),
            'product_color': self.color.id,
            'so_tien': 100000
        }
        create_resp = self.client.post('/api/v1/accounting/payments/', pay_data)
        self.assertEqual(create_resp.status_code, status.HTTP_403_FORBIDDEN)
        
        del_resp = self.client.delete(f'/api/v1/accounting/payments/{self.payment.id}/')
        self.assertEqual(del_resp.status_code, status.HTTP_403_FORBIDDEN)

    def test_export_auto_price_and_patch_recalculates_thanh_tien(self):
        self.client.force_authenticate(user=self.accountant)

        # POST without don_gia looks up ProductPrice.don_gia (50000) and computes thanh_tien
        create_resp = self.client.post('/api/v1/accounting/exports/', {
            'ngay_xuat': str(datetime.date.today()),
            'ma_hang': 'Ao-Polo',
            'mau': 'Xanh',
            'so_luong_xuat': 15,
        })
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(create_resp.data['don_gia'], 50000)
        self.assertEqual(create_resp.data['thanh_tien'], 750000)

        export_id = create_resp.data['id']

        # PATCH so_luong_xuat and don_gia recalculates thanh_tien
        patch_resp = self.client.patch(f'/api/v1/accounting/exports/{export_id}/', {
            'so_luong_xuat': 20,
            'don_gia': 60000,
        })
        self.assertEqual(patch_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_resp.data['thanh_tien'], 1200000)

    def test_price_list_auto_creates_missing_and_includes_quantity(self):
        new_color = ProductColor.objects.create(product=self.product, name='Do', quantity=250)
        self.client.force_authenticate(user=self.accountant)

        resp = self.client.get('/api/v1/accounting/prices/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        items = resp.data['results'] if 'results' in resp.data else resp.data
        do_item = next((i for i in items if i['product_color'] == new_color.id), None)
        self.assertIsNotNone(do_item)
        self.assertEqual(do_item['quantity'], 250)
        self.assertEqual(do_item['product_name'], 'Ao-Polo')
        self.assertEqual(do_item['color_name'], 'Do')

    def test_payment_non_positive_and_export_product_change_recalculates(self):
        self.client.force_authenticate(user=self.accountant)

        # Payment so_tien <= 0 rejected
        bad_pay = self.client.post('/api/v1/accounting/payments/', {
            'ngay_thanh_toan': str(datetime.date.today()),
            'product_color': self.color.id,
            'so_tien': 0,
        })
        self.assertEqual(bad_pay.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('so_tien', bad_pay.data)

        # Changing ExportReport ma_hang/mau without don_gia looks up new ProductPrice
        new_color = ProductColor.objects.create(product=self.product, name='Tim', quantity=50)
        ProductPrice.objects.create(product_color=new_color, don_gia=80000, gia_cm=15000, updated_by=self.accountant)
        patch_resp = self.client.patch(f'/api/v1/accounting/exports/{self.export.id}/', {
            'mau': 'Tim',
        })
        self.assertEqual(patch_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_resp.data['don_gia'], 80000)
        self.assertEqual(patch_resp.data['thanh_tien'], 800000)

    def test_accounting_dashboard_excel_export_api(self):
        url = '/api/v1/accounting/exports/dashboard-excel/'
        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get(url).status_code, status.HTTP_401_UNAUTHORIZED)

        for denied_user in [self.worker, self.manager, self.kho]:
            self.client.force_authenticate(user=denied_user)
            self.assertEqual(self.client.get(url).status_code, status.HTTP_403_FORBIDDEN)

        for allowed_user in [self.accountant, self.premium]:
            self.client.force_authenticate(user=allowed_user)
            resp = self.client.get(url)
            self.assertEqual(resp.status_code, status.HTTP_200_OK)
            self.assertEqual(resp['Content-Type'], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
            wb = openpyxl.load_workbook(io.BytesIO(resp.content))
            self.assertEqual(
                wb.sheetnames,
                ['Theo Dõi Doanh Thu & Xuất Hàng', 'Lịch Sử Xuất Hàng Chi Tiết', 'Lịch Sử Thanh Toán Chi Tiết'],
            )
            self.assertGreaterEqual(wb['Theo Dõi Doanh Thu & Xuất Hàng'].max_row, 2)
            self.assertGreaterEqual(wb['Lịch Sử Xuất Hàng Chi Tiết'].max_row, 2)
            self.assertGreaterEqual(wb['Lịch Sử Thanh Toán Chi Tiết'].max_row, 2)

