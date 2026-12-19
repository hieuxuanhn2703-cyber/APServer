from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenRefreshView
from Working.auth_utils import verify_credentials
from Working.models import AppUser
from ProcessMonitoring.api.permissions import IsAuthenticatedAppUser

def get_tokens_for_user(user):
    refresh = RefreshToken()
    refresh['user_id'] = user.id
    return {
        'refresh': str(refresh),
        'access': str(refresh.access_token),
    }

class AppUserTokenObtainView(APIView):
    """
    Takes a set of user credentials (account and password) and returns an access and refresh JWT token
    to prove the authentication of those credentials.
    """
    permission_classes = [AllowAny]
    
    def post(self, request, *args, **kwargs):
        account = request.data.get('account')
        password = request.data.get('password')
        
        if not account or not password:
            return Response({"error": "Vui lòng cung cấp tài khoản và mật khẩu."}, status=status.HTTP_400_BAD_REQUEST)
            
        user = verify_credentials(account, password)
        if user:
            if not user.is_approved:
                return Response({"error": "Tài khoản chưa được duyệt."}, status=status.HTTP_403_FORBIDDEN)
            tokens = get_tokens_for_user(user)
            return Response(tokens, status=status.HTTP_200_OK)
            
        return Response({"error": "Tài khoản hoặc mật khẩu không đúng."}, status=status.HTTP_401_UNAUTHORIZED)

class AppUserTokenRefreshView(TokenRefreshView):
    """
    Takes a refresh type JSON web token and returns an access type JSON web
    token if the refresh token is valid.
    """
    pass

class UserProfileView(APIView):
    """
    Returns the authenticated user's profile information.
    """
    permission_classes = [IsAuthenticatedAppUser]
    
    def get(self, request, *args, **kwargs):
        user = request.user
        return Response({
            "id": user.id,
            "account": user.account,
            "name": user.name,
            "role": user.role,
        })


class ChangePasswordAPIView(APIView):
    """
    Allows the authenticated AppUser to change their own password.
    Replicates Working/views.py::change_password_view validation.
    """
    permission_classes = [IsAuthenticatedAppUser]

    def post(self, request, *args, **kwargs):
        raw_old = request.data.get("old_password")
        raw_new = request.data.get("new_password")
        raw_confirm = request.data.get("confirm_password")

        old_password = "" if raw_old is None else str(raw_old)
        new_password = "" if raw_new is None else str(raw_new)
        confirm_password = "" if raw_confirm is None else str(raw_confirm)

        if request.user.password != old_password:
            return Response(
                {"error": "Mật khẩu cũ không chính xác."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if new_password != confirm_password:
            return Response(
                {"error": "Mật khẩu mới không khớp."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if len(new_password) < 1:
            return Response(
                {"error": "Vui lòng nhập mật khẩu mới."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        request.user.password = new_password
        request.user.save(update_fields=["password"])
        return Response(
            {"message": "Đổi mật khẩu thành công."},
            status=status.HTTP_200_OK,
        )


ALLOWED_REGISTER_ROLES = [
    "BASIC",
    "HOAN_THIEN",
    "KCS",
    "NHA_CAT",
    "KHO",
    "KE_TOAN",
    "QUAN_LY",
]


class RegisterAPIView(APIView):
    """
    Public registration endpoint creating an unapproved AppUser (is_approved=False).
    Replicates Working/views.py::register_view validation.
    """
    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        name = str(request.data.get("name") or "").strip()
        account = str(request.data.get("account") or "").strip()
        raw_pw = request.data.get("password")
        raw_confirm = request.data.get("confirm_password")
        password = "" if raw_pw is None else str(raw_pw)
        confirm_password = "" if raw_confirm is None else str(raw_confirm)
        role = str(request.data.get("role") or "BASIC").strip()

        if not name:
            return Response(
                {"error": "Vui lòng nhập họ và tên."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not account:
            return Response(
                {"error": "Vui lòng nhập tên tài khoản."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if len(password) < 1:
            return Response(
                {"error": "Vui lòng nhập mật khẩu."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if password != confirm_password:
            return Response(
                {"error": "Mật khẩu nhập lại không khớp."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if role not in ALLOWED_REGISTER_ROLES:
            return Response(
                {"error": "Bộ phận không hợp lệ."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if AppUser.objects.filter(account=account).exists():
            return Response(
                {"error": "Tài khoản này đã tồn tại, vui lòng chọn tên khác."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = AppUser.objects.create(
            name=name,
            account=account,
            password=password,
            role=role,
            is_approved=False,
        )
        return Response(
            {
                "message": "Đăng ký thành công! Vui lòng chờ quản trị viên phê duyệt tài khoản.",
                "account": user.account,
                "role": user.role,
            },
            status=status.HTTP_201_CREATED,
        )
