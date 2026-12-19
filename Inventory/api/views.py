import datetime
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.filters import SearchFilter, OrderingFilter
from Inventory.models import MaterialReceipt, MaterialIssue
from Inventory.services import get_inventory_summary_data
from Working.services import (
    clean_filter_options,
    clean_query_list,
    get_cascade_filter_options,
)
from .serializers import MaterialReceiptSerializer, MaterialIssueSerializer
from .permissions import InventoryAccessPolicy, IsInventoryViewer
from ProcessMonitoring.api.permissions import IsAuthenticatedAppUser


def _parse_iso_date(val):
    if not val:
        return None
    try:
        return datetime.date.fromisoformat(str(val).strip())
    except (ValueError, TypeError):
        return None


RECEIPT_FILTER_SPECS = {
    'ma_hang': {'param': 'ma_hang', 'lookup': 'ma_hang__in', 'field': 'ma_hang'},
    'mau': {'param': 'mau', 'lookup': 'mau__in', 'field': 'mau'},
    'ten_vat_tu': {'param': 'ten_vat_tu', 'lookup': 'ten_vat_tu__in', 'field': 'ten_vat_tu'},
    'don_vi': {'param': 'don_vi', 'lookup': 'don_vi__in', 'field': 'don_vi'},
    'nguoi_nhap_name': {'param': 'nguoi_nhap_name', 'lookup': 'nguoi_nhap__name__in', 'field': 'nguoi_nhap__name'},
}

ISSUE_FILTER_SPECS = {
    'ma_hang': {'param': 'ma_hang', 'lookup': 'ma_hang__in', 'field': 'ma_hang'},
    'mau': {'param': 'mau', 'lookup': 'mau__in', 'field': 'mau'},
    'ten_vat_tu': {'param': 'ten_vat_tu', 'lookup': 'ten_vat_tu__in', 'field': 'ten_vat_tu'},
    'don_vi': {'param': 'don_vi', 'lookup': 'don_vi__in', 'field': 'don_vi'},
    'nguoi_nhan': {'param': 'nguoi_nhan', 'lookup': 'nguoi_nhan__in', 'field': 'nguoi_nhan'},
    'nguoi_xuat_name': {'param': 'nguoi_xuat_name', 'lookup': 'nguoi_xuat__name__in', 'field': 'nguoi_xuat__name'},
}


def _apply_specs_filter(qs, query_params, filter_specs):
    for spec in filter_specs.values():
        vals = clean_query_list(query_params, spec['param'])
        if vals:
            qs = qs.filter(**{spec['lookup']: vals})
    return qs


class MaterialReceiptViewSet(viewsets.ModelViewSet):
    """
    CRUD API for MaterialReceipt.
    - KHO, QUAN_LY: GET, POST
    - PREMIUM, QUAN_LY, KE_TOAN: GET, PUT, PATCH (DELETE: PREMIUM, QUAN_LY)
    """
    queryset = MaterialReceipt.objects.select_related('nguoi_nhap').all().order_by('-ngay_nhap', '-created_at')
    serializer_class = MaterialReceiptSerializer
    permission_classes = [IsAuthenticatedAppUser, InventoryAccessPolicy]
    filter_backends = [SearchFilter, OrderingFilter]
    search_fields = ['ma_hang', 'mau', 'ten_vat_tu']
    ordering_fields = ['ngay_nhap', 'created_at', 'so_luong']

    def _build_base_queryset(self):
        qs = super().get_queryset()
        start_date = _parse_iso_date(self.request.query_params.get('start_date'))
        end_date = _parse_iso_date(self.request.query_params.get('end_date'))
        if start_date:
            qs = qs.filter(ngay_nhap__gte=start_date)
        if end_date:
            qs = qs.filter(ngay_nhap__lte=end_date)
        return qs

    def get_queryset(self):
        return _apply_specs_filter(
            self._build_base_queryset(),
            self.request.query_params,
            RECEIPT_FILTER_SPECS,
        )

    @action(detail=False, methods=['get'], url_path='filter-options')
    def filter_options(self, request):
        columns = get_cascade_filter_options(
            self._build_base_queryset(),
            RECEIPT_FILTER_SPECS,
            request.query_params,
        )
        return Response({'columns': columns})

    def perform_create(self, serializer):
        serializer.save(nguoi_nhap=self.request.user)


class MaterialIssueViewSet(viewsets.ModelViewSet):
    """
    CRUD API for MaterialIssue.
    - KHO, QUAN_LY: GET, POST
    - PREMIUM, QUAN_LY, KE_TOAN: GET, PUT, PATCH (DELETE: PREMIUM, QUAN_LY)
    """
    queryset = MaterialIssue.objects.select_related('nguoi_xuat', 'receipt').all().order_by('-ngay_xuat', '-created_at')
    serializer_class = MaterialIssueSerializer
    permission_classes = [IsAuthenticatedAppUser, InventoryAccessPolicy]
    filter_backends = [SearchFilter, OrderingFilter]
    search_fields = ['ma_hang', 'mau', 'ten_vat_tu', 'nguoi_nhan']
    ordering_fields = ['ngay_xuat', 'created_at', 'so_luong']

    def _build_base_queryset(self):
        qs = super().get_queryset()
        start_date = _parse_iso_date(self.request.query_params.get('start_date'))
        end_date = _parse_iso_date(self.request.query_params.get('end_date'))
        if start_date:
            qs = qs.filter(ngay_xuat__gte=start_date)
        if end_date:
            qs = qs.filter(ngay_xuat__lte=end_date)
        return qs

    def get_queryset(self):
        return _apply_specs_filter(
            self._build_base_queryset(),
            self.request.query_params,
            ISSUE_FILTER_SPECS,
        )

    @action(detail=False, methods=['get'], url_path='filter-options')
    def filter_options(self, request):
        columns = get_cascade_filter_options(
            self._build_base_queryset(),
            ISSUE_FILTER_SPECS,
            request.query_params,
        )
        return Response({'columns': columns})

    def perform_create(self, serializer):
        serializer.save(nguoi_xuat=self.request.user)


class InventorySummaryAPIView(APIView):
    """
    Read-only endpoint that returns computed inventory stock.
    Supports query parameters: ma_hang, mau, ten_vat_tu, don_vi.
    """
    permission_classes = [IsAuthenticatedAppUser, IsInventoryViewer]

    def get(self, request, *args, **kwargs):
        filter_ma_hang = clean_query_list(request.query_params, 'ma_hang')
        filter_mau = clean_query_list(request.query_params, 'mau')
        filter_ten_vat_tu = clean_query_list(request.query_params, 'ten_vat_tu')
        filter_don_vi = clean_query_list(request.query_params, 'don_vi')

        data = get_inventory_summary_data(
            filter_ma_hang=filter_ma_hang if filter_ma_hang else None,
            filter_mau=filter_mau if filter_mau else None,
            filter_ten_vat_tu=filter_ten_vat_tu if filter_ten_vat_tu else None,
            filter_don_vi=filter_don_vi if filter_don_vi else None,
        )
        return Response(data)


class InventorySummaryFilterOptionsAPIView(APIView):
    """
    Returns cascading Excel-style filter options across the computed inventory summary rows.
    """
    permission_classes = [IsAuthenticatedAppUser, IsInventoryViewer]

    SUMMARY_KEYS = ('ma_hang', 'mau', 'ten_vat_tu', 'don_vi')

    def get(self, request, *args, **kwargs):
        all_rows = get_inventory_summary_data()
        active = {k: clean_query_list(request.query_params, k) for k in self.SUMMARY_KEYS}

        columns = {}
        for col in self.SUMMARY_KEYS:
            matching_vals = []
            for row in all_rows:
                if all(
                    not active[other] or row.get(other) in active[other]
                    for other in self.SUMMARY_KEYS
                    if other != col
                ):
                    matching_vals.append(row.get(col))
            columns[col] = {
                'options': clean_filter_options(matching_vals),
                'selected': active[col],
            }

        return Response({'columns': columns})
