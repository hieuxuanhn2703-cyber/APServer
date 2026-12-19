from rest_framework import permissions

class IsAppUser(permissions.BasePermission):
    """Xác thực AppUser cơ bản."""
    def has_permission(self, request, view):
        return bool(request.user and hasattr(request.user, 'role'))

class IsAdminOrManager(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user and hasattr(request.user, 'role') and
            request.user.role in ['PREMIUM', 'QUAN_LY']
        )

class IsPremiumAdmin(permissions.BasePermission):
    """Chỉ cho phép PREMIUM (Admin cấp cao), chặn QUAN_LY."""
    def has_permission(self, request, view):
        return bool(
            request.user and hasattr(request.user, 'role') and
            request.user.role == 'PREMIUM'
        )

class IsProductionDashboardViewer(permissions.BasePermission):
    """
    Quyền truy cập xem Dashboard và Tracking sản xuất.
    Cho phép PREMIUM, QUAN_LY, KE_TOAN.
    """
    def has_permission(self, request, view):
        return bool(
            request.user and hasattr(request.user, 'role') and
            request.user.role in ['PREMIUM', 'QUAN_LY', 'KE_TOAN']
        )

class IsBasicWorker(permissions.BasePermission):
    """Quyền ghi nhận dữ liệu Sản xuất (May). Cho phép BASIC, PREMIUM, QUAN_LY."""
    def has_permission(self, request, view):
        return bool(
            request.user and hasattr(request.user, 'role') and
            request.user.role in ['BASIC', 'PREMIUM', 'QUAN_LY']
        )

class IsFinishingWorker(permissions.BasePermission):
    """Quyền ghi nhận dữ liệu Hoàn thiện. Cho phép HOAN_THIEN, PREMIUM, QUAN_LY."""
    def has_permission(self, request, view):
        return bool(
            request.user and hasattr(request.user, 'role') and
            request.user.role in ['HOAN_THIEN', 'PREMIUM', 'QUAN_LY']
        )

class IsKcsWorker(permissions.BasePermission):
    """Quyền ghi nhận dữ liệu KCS. Cho phép KCS, PREMIUM, QUAN_LY."""
    def has_permission(self, request, view):
        return bool(
            request.user and hasattr(request.user, 'role') and
            request.user.role in ['KCS', 'PREMIUM', 'QUAN_LY']
        )

class IsCutWorker(permissions.BasePermission):
    """Quyền ghi nhận dữ liệu Tổ Cắt. Cho phép NHA_CAT, PREMIUM, QUAN_LY."""
    def has_permission(self, request, view):
        return bool(
            request.user and hasattr(request.user, 'role') and
            request.user.role in ['NHA_CAT', 'PREMIUM', 'QUAN_LY']
        )

class IsFinishingTicketCreator(permissions.BasePermission):
    """
    Quyền tạo phiếu ngoại lệ (Trả hàng lỗi, Lấy mẫu).
    Kế thừa đúng quy tắc bảo mật legacy: Chỉ vai trò HOAN_THIEN mới có quyền tạo phiếu mới.
    PREMIUM và QUAN_LY bị chặn tạo phiếu (chỉ có quyền duyệt/nhận lại).
    """
    def has_permission(self, request, view):
        return bool(
            request.user and hasattr(request.user, 'role') and
            request.user.role == 'HOAN_THIEN'
        )

class IsCutViewAllowed(permissions.BasePermission):
    """Quyền xem danh sách / chi tiết báo cáo Cắt (bao gồm cả Kế toán xem Dashboard)."""
    def has_permission(self, request, view):
        return bool(
            request.user and hasattr(request.user, 'role') and
            request.user.role in ['NHA_CAT', 'PREMIUM', 'QUAN_LY', 'KE_TOAN']
        )

class IsProcessViewAllowed(permissions.BasePermission):
    """Quyền xem danh sách / chi tiết báo cáo Sản xuất (bao gồm cả Kế toán xem Dashboard)."""
    def has_permission(self, request, view):
        return bool(
            request.user and hasattr(request.user, 'role') and
            request.user.role in ['BASIC', 'PREMIUM', 'QUAN_LY', 'KE_TOAN']
        )

class IsKcsViewAllowed(permissions.BasePermission):
    """Quyền xem danh sách / chi tiết báo cáo KCS (bao gồm cả Kế toán xem Dashboard)."""
    def has_permission(self, request, view):
        return bool(
            request.user and hasattr(request.user, 'role') and
            request.user.role in ['KCS', 'PREMIUM', 'QUAN_LY', 'KE_TOAN']
        )

class IsFinishingViewAllowed(permissions.BasePermission):
    """Quyền xem danh sách / chi tiết báo cáo Hoàn thiện (bao gồm cả Kế toán xem Dashboard)."""
    def has_permission(self, request, view):
        return bool(
            request.user and hasattr(request.user, 'role') and
            request.user.role in ['HOAN_THIEN', 'PREMIUM', 'QUAN_LY', 'KE_TOAN']
        )

class IsOwnerOrAdmin(permissions.BasePermission):
    """
    Deprecated alias kept for backwards imports; only PREMIUM and QUAN_LY may modify/delete reports.
    """
    def has_object_permission(self, request, view, obj):
        return bool(
            request.user and hasattr(request.user, 'role') and
            request.user.role in ['PREMIUM', 'QUAN_LY']
        )

class DenyTicketMutation(permissions.BasePermission):
    """Chặn hoàn toàn sửa/xóa phiếu ngoại lệ (cả worker lẫn QUAN_LY/PREMIUM)."""
    def has_permission(self, request, view):
        return False

