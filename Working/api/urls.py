from django.urls import path, include
from rest_framework.routers import DefaultRouter
from Working.api.views import (
    AppUserViewSet,
    ProductViewSet,
    ProductColorViewSet,
    ProductSizeViewSet,
    CascadeConfigAPIView,
    CutReportViewSet,
    ProcessReportViewSet,
    KcsReportViewSet,
    FinishingReportViewSet,
    DefectReturnReportViewSet,
    SampleTakeReportViewSet,
    DashboardCutAPIView,
    DashboardProcessAPIView,
    DashboardKcsAPIView,
    DashboardFinishingAPIView,
    DashboardTrackingAPIView,
    DashboardTrackingFilterOptionsAPIView,
    TrackingExportExcelAPIView,
    CutExportExcelAPIView,
    ProcessExportExcelAPIView,
    KcsExportExcelAPIView,
    FinishingExportExcelAPIView,
)

router = DefaultRouter()
router.register(r'users', AppUserViewSet, basename='users')
router.register(r'config/products', ProductViewSet, basename='config-products')
router.register(r'config/colors', ProductColorViewSet, basename='config-colors')
router.register(r'config/sizes', ProductSizeViewSet, basename='config-sizes')
router.register(r'reports/cut', CutReportViewSet, basename='reports-cut')
router.register(r'reports/process', ProcessReportViewSet, basename='reports-process')
router.register(r'reports/kcs', KcsReportViewSet, basename='reports-kcs')
router.register(r'reports/finishing', FinishingReportViewSet, basename='reports-finishing')
router.register(r'exceptions/defects', DefectReturnReportViewSet, basename='exceptions-defects')
router.register(r'exceptions/samples', SampleTakeReportViewSet, basename='exceptions-samples')

urlpatterns = [
    path('', include(router.urls)),
    path('config/cascade/', CascadeConfigAPIView.as_view(), name='config-cascade'),
    path('dashboards/cut/', DashboardCutAPIView.as_view(), name='dashboard-cut'),
    path('dashboards/process/', DashboardProcessAPIView.as_view(), name='dashboard-process'),
    path('dashboards/kcs/', DashboardKcsAPIView.as_view(), name='dashboard-kcs'),
    path('dashboards/finishing/', DashboardFinishingAPIView.as_view(), name='dashboard-finishing'),
    path('dashboards/tracking/', DashboardTrackingAPIView.as_view(), name='dashboard-tracking'),
    path('dashboards/tracking/filter-options/', DashboardTrackingFilterOptionsAPIView.as_view(), name='dashboard-tracking-filter-options'),
    path('exports/tracking/', TrackingExportExcelAPIView.as_view(), name='export-tracking-excel'),
    path('exports/cut/', CutExportExcelAPIView.as_view(), name='export-cut-excel'),
    path('exports/process/', ProcessExportExcelAPIView.as_view(), name='export-process-excel'),
    path('exports/kcs/', KcsExportExcelAPIView.as_view(), name='export-kcs-excel'),
    path('exports/finishing/', FinishingExportExcelAPIView.as_view(), name='export-finishing-excel'),
]
