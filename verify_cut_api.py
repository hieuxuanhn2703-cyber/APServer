import os
import django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ProcessMonitoring.settings')
django.setup()

from rest_framework.test import APIClient
from Working.models import AppUser, Product, ProductColor, CutReport

# Set up test data
admin, _ = AppUser.objects.get_or_create(account='admin_test', defaults={'name': 'Admin', 'role': 'PREMIUM', 'password': '123'})
user_a, _ = AppUser.objects.get_or_create(account='worker_a', defaults={'name': 'Worker A', 'role': 'NHA_CAT', 'password': '123'})
user_b, _ = AppUser.objects.get_or_create(account='worker_b', defaults={'name': 'Worker B', 'role': 'NHA_CAT', 'password': '123'})
user_kcs, _ = AppUser.objects.get_or_create(account='worker_kcs', defaults={'name': 'Worker KCS', 'role': 'KCS', 'password': '123'})

product, _ = Product.objects.get_or_create(name='A101')
ProductColor.objects.get_or_create(product=product, name='Đỏ')

client_a = APIClient(SERVER_NAME='localhost')
client_a.force_authenticate(user=user_a)

client_b = APIClient(SERVER_NAME='localhost')
client_b.force_authenticate(user=user_b)

client_kcs = APIClient(SERVER_NAME='localhost')
client_kcs.force_authenticate(user=user_kcs)

client_anon = APIClient(SERVER_NAME='localhost')

print("--- 2. Verify Cut-specific backend behavior ---")
# valid Cut submission
response = client_a.post('/api/v1/working/reports/cut/', {
    'ngay_lam_viec': '2026-10-01',
    'ma_hang': 'A101',
    'mau': 'Đỏ',
    'cat_chinh': 100
}, format='json')
print("valid Cut submission: PASS" if response.status_code == 201 else f"valid Cut submission: FAIL ({response.status_code})")
report_id = response.data['id']

# missing required field
response = client_a.post('/api/v1/working/reports/cut/', {
    'ngay_lam_viec': '2026-10-01',
    'mau': 'Đỏ',
    'cat_chinh': 100
}, format='json')
print("missing required field: PASS" if response.status_code == 400 else f"missing required field: FAIL ({response.status_code})")

# invalid product
response = client_a.post('/api/v1/working/reports/cut/', {
    'ngay_lam_viec': '2026-10-01',
    'ma_hang': 'INVALID_PROD',
    'mau': 'Đỏ',
    'cat_chinh': 100
}, format='json')
print("invalid product: PASS" if response.status_code == 400 else f"invalid product: FAIL ({response.status_code})")

# invalid product/color combination
response = client_a.post('/api/v1/working/reports/cut/', {
    'ngay_lam_viec': '2026-10-01',
    'ma_hang': 'A101',
    'mau': 'Xanh',
    'cat_chinh': 100
}, format='json')
print("invalid product/color combination: PASS" if response.status_code == 400 else f"invalid product/color combination: FAIL ({response.status_code})")

# negative quantity
response = client_a.post('/api/v1/working/reports/cut/', {
    'ngay_lam_viec': '2026-10-01',
    'ma_hang': 'A101',
    'mau': 'Đỏ',
    'cat_chinh': -10
}, format='json')
print("negative quantity: PASS" if response.status_code == 400 else f"negative quantity: FAIL ({response.status_code})")

# unauthenticated request
response = client_anon.post('/api/v1/working/reports/cut/', {
    'ngay_lam_viec': '2026-10-01',
    'ma_hang': 'A101',
    'mau': 'Đỏ',
    'cat_chinh': 100
}, format='json')
print("unauthenticated request: PASS" if response.status_code in [401, 403] else f"unauthenticated request: FAIL ({response.status_code})")

# unauthorized role
response = client_kcs.post('/api/v1/working/reports/cut/', {
    'ngay_lam_viec': '2026-10-01',
    'ma_hang': 'A101',
    'mau': 'Đỏ',
    'cat_chinh': 100
}, format='json')
print("unauthorized role: PASS" if response.status_code == 403 else f"unauthorized role: FAIL ({response.status_code})")


print("\n--- 3. Verify ownership ---")
# User A created CutReport above, verify nguoi_nhap == User A
report = CutReport.objects.get(id=report_id)
print("verify nguoi_nhap == User A: PASS" if report.nguoi_nhap == user_a else "verify nguoi_nhap == User A: FAIL")

# User B attempt to access User A's object
response = client_b.get(f'/api/v1/working/reports/cut/{report_id}/', format='json')
print("attempt to access User A's object: PASS (404)" if response.status_code == 404 else f"attempt to access User A's object: FAIL ({response.status_code})")

# Confirm React request payload does NOT contain nguoi_nhap (it's ignored by the serializer's read_only and BaseTrackingViewSet assignment)
response = client_a.post('/api/v1/working/reports/cut/', {
    'ngay_lam_viec': '2026-10-01',
    'ma_hang': 'A101',
    'mau': 'Đỏ',
    'cat_chinh': 100,
    'nguoi_nhap': user_b.id
}, format='json')
report2 = CutReport.objects.get(id=response.data['id'])
print("nguoi_nhap ignored on POST: PASS" if report2.nguoi_nhap == user_a else "nguoi_nhap ignored on POST: FAIL")
