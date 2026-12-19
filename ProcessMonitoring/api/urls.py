from django.urls import path, include
from .views import HealthCheckView
from .auth_views import (
    AppUserTokenObtainView,
    AppUserTokenRefreshView,
    UserProfileView,
    ChangePasswordAPIView,
    RegisterAPIView,
)

app_name = 'api'

urlpatterns = [
    path('health/', HealthCheckView.as_view(), name='health-check'),
    path('auth/token/', AppUserTokenObtainView.as_view(), name='token_obtain_pair'),
    path('auth/token/refresh/', AppUserTokenRefreshView.as_view(), name='token_refresh'),
    path('auth/me/', UserProfileView.as_view(), name='user_profile'),
    path('auth/change-password/', ChangePasswordAPIView.as_view(), name='change_password'),
    path('auth/register/', RegisterAPIView.as_view(), name='register_api'),
    
    # Inventory API
    path('inventory/', include('Inventory.api.urls', namespace='inventory_api')),
    
    # Accounting API
    path('accounting/', include('Accounting.api.urls')),
    
    # Working API
    path('working/', include('Working.api.urls')),
]
