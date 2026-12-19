from rest_framework.test import APITestCase
from rest_framework import status
from django.urls import reverse
from Working.models import AppUser
from rest_framework_simplejwt.tokens import AccessToken
from rest_framework.views import APIView
from rest_framework.response import Response
from ProcessMonitoring.api.permissions import HasRole, IsAuthenticatedAppUser
from django.urls import path

# Dummy view for testing roles
class DummyRoleView(APIView):
    permission_classes = [IsAuthenticatedAppUser, HasRole(["PREMIUM"])]
    def get(self, request):
        return Response({"status": "premium_ok"})

class AuthTests(APITestCase):
    
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        # Ensure our dummy view is routable for this test suite
        from ProcessMonitoring.api.urls import urlpatterns
        urlpatterns.append(path('test-premium-role/', DummyRoleView.as_view(), name='test-premium-role'))

    def setUp(self):
        # Create users for testing
        self.basic_user = AppUser.objects.create(
            name="Basic User", account="basic1", password="password123", role="BASIC", is_approved=True
        )
        self.premium_user = AppUser.objects.create(
            name="Premium User", account="premium1", password="password123", role="PREMIUM", is_approved=True
        )
        self.unapproved_user = AppUser.objects.create(
            name="Unapproved", account="unapp1", password="password123", role="BASIC", is_approved=False
        )
        
        self.login_url = reverse('api:token_obtain_pair')
        self.refresh_url = reverse('api:token_refresh')
        self.me_url = reverse('api:user_profile')
        self.change_password_url = reverse('api:change_password')
        self.register_url = reverse('api:register_api')

    def test_valid_login(self):
        response = self.client.post(self.login_url, {"account": "basic1", "password": "password123"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)
        
        # Verify the access token contains user_id
        token = AccessToken(response.data['access'])
        self.assertEqual(token['user_id'], self.basic_user.id)

    def test_invalid_login(self):
        response = self.client.post(self.login_url, {"account": "basic1", "password": "wrong"})
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        
    def test_missing_credentials(self):
        response = self.client.post(self.login_url, {"account": "basic1"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_unapproved_user_login(self):
        response = self.client.post(self.login_url, {"account": "unapp1", "password": "password123"})
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_token_refresh(self):
        # 1. Login to get refresh token
        login_resp = self.client.post(self.login_url, {"account": "basic1", "password": "password123"})
        refresh_token = login_resp.data['refresh']
        
        # 2. Use refresh token
        refresh_resp = self.client.post(self.refresh_url, {"refresh": refresh_token})
        self.assertEqual(refresh_resp.status_code, status.HTTP_200_OK)
        self.assertIn('access', refresh_resp.data)

    def test_invalid_token_refresh(self):
        response = self.client.post(self.refresh_url, {"refresh": "fake_token"})
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_authenticated_me_endpoint(self):
        login_resp = self.client.post(self.login_url, {"account": "basic1", "password": "password123"})
        access_token = login_resp.data['access']
        
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + access_token)
        response = self.client.get(self.me_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['id'], self.basic_user.id)
        self.assertEqual(response.data['role'], "BASIC")

    def test_unauthenticated_me_endpoint(self):
        response = self.client.get(self.me_url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_change_password_requires_auth(self):
        response = self.client.post(self.change_password_url, {
            "old_password": "password123",
            "new_password": "newpassword123",
            "confirm_password": "newpassword123",
        })
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_change_password_validation_and_success(self):
        login_resp = self.client.post(self.login_url, {"account": "basic1", "password": "password123"})
        access_token = login_resp.data['access']
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + access_token)

        # Wrong old password
        resp_wrong = self.client.post(self.change_password_url, {
            "old_password": "wrong",
            "new_password": "newpassword123",
            "confirm_password": "newpassword123",
        })
        self.assertEqual(resp_wrong.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(resp_wrong.data.get("error"), "Mật khẩu cũ không chính xác.")

        # Mismatched new passwords
        resp_mismatch = self.client.post(self.change_password_url, {
            "old_password": "password123",
            "new_password": "newpassword123",
            "confirm_password": "other",
        })
        self.assertEqual(resp_mismatch.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(resp_mismatch.data.get("error"), "Mật khẩu mới không khớp.")

        # Empty new password
        resp_empty = self.client.post(self.change_password_url, {
            "old_password": "password123",
            "new_password": "",
            "confirm_password": "",
        })
        self.assertEqual(resp_empty.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(resp_empty.data.get("error"), "Vui lòng nhập mật khẩu mới.")

        # Valid change
        resp_ok = self.client.post(self.change_password_url, {
            "old_password": "password123",
            "new_password": "newpassword123",
            "confirm_password": "newpassword123",
        })
        self.assertEqual(resp_ok.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_ok.data.get("message"), "Đổi mật khẩu thành công.")

        # Verify login works with new password and fails with old password
        self.client.credentials()
        old_login = self.client.post(self.login_url, {"account": "basic1", "password": "password123"})
        self.assertEqual(old_login.status_code, status.HTTP_401_UNAUTHORIZED)
        new_login = self.client.post(self.login_url, {"account": "basic1", "password": "newpassword123"})
        self.assertEqual(new_login.status_code, status.HTTP_200_OK)

    def test_register_api_validation_and_roles(self):
        # 1. Successful registration for allowed roles creates unapproved user (201)
        for idx, role in enumerate(["BASIC", "NHA_CAT", "KCS", "HOAN_THIEN", "KHO", "KE_TOAN", "QUAN_LY"]):
            acct = f"reg_user_{idx}"
            resp = self.client.post(self.register_url, {
                "name": f"Reg {role}",
                "account": acct,
                "password": "pw123",
                "confirm_password": "pw123",
                "role": role,
            })
            self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
            created = AppUser.objects.get(account=acct)
            self.assertEqual(created.role, role)
            self.assertFalse(created.is_approved)

        # Unapproved registered user cannot log in yet (403)
        login_resp = self.client.post(self.login_url, {"account": "reg_user_0", "password": "pw123"})
        self.assertEqual(login_resp.status_code, status.HTTP_403_FORBIDDEN)

        # 2. Duplicate account rejected (400)
        dup = self.client.post(self.register_url, {
            "name": "Dup",
            "account": "basic1",
            "password": "pw1",
            "confirm_password": "pw1",
            "role": "BASIC",
        })
        self.assertEqual(dup.status_code, status.HTTP_400_BAD_REQUEST)

        # 3. Mismatched passwords rejected (400)
        mismatch = self.client.post(self.register_url, {
            "name": "Mismatch",
            "account": "mismatch_u",
            "password": "pw1",
            "confirm_password": "pw2",
            "role": "BASIC",
        })
        self.assertEqual(mismatch.status_code, status.HTTP_400_BAD_REQUEST)

        # 4. PREMIUM and invalid roles rejected (400)
        for bad_role in ["PREMIUM", "SUPERUSER"]:
            bad_resp = self.client.post(self.register_url, {
                "name": "Bad Role",
                "account": f"bad_{bad_role}",
                "password": "pw1",
                "confirm_password": "pw1",
                "role": bad_role,
            })
            self.assertEqual(bad_resp.status_code, status.HTTP_400_BAD_REQUEST)

        # 5. Missing required fields rejected (400)
        empty_name = self.client.post(self.register_url, {
            "name": "   ",
            "account": "empty_n",
            "password": "pw1",
            "confirm_password": "pw1",
            "role": "BASIC",
        })
        self.assertEqual(empty_name.status_code, status.HTTP_400_BAD_REQUEST)
