from rest_framework import viewsets, permissions, status
from rest_framework.exceptions import ValidationError
from rest_framework.views import APIView
from rest_framework.decorators import action
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import OrderingFilter
from django.db import transaction
from django.db.models import Sum, F, ProtectedError
import datetime

from Working.services import (
    parse_date_range,
    clean_query_list,
    parse_int_list,
    clean_filter_options,
    get_cascade_filter_options,
    get_cut_dashboard_data,
    get_process_dashboard_data,
    get_kcs_dashboard_data,
    get_finishing_dashboard_data,
    get_tracking_dashboard_data,
    calculate_cumulative_totals_cut,
    calculate_cumulative_totals_prod,
    calculate_cumulative_totals_kcs,
    calculate_cumulative_totals_finishing,
)
from Working.excel_exports import (
    build_tracking_workbook,
    build_cut_workbook,
    build_process_workbook,
    build_kcs_workbook,
    build_finishing_workbook,
    workbook_to_response,
)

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
    SampleTakeReport,
    DefectReceiveLog,
    SampleReceiveLog
)

from Working.api.serializers import (
    AppUserSerializer,
    AppUserCreateSerializer,
    ProductSerializer,
    ProductColorSerializer,
    ProductSizeSerializer,
    CutReportSerializer,
    ProcessReportSerializer,
    KcsReportSerializer,
    FinishingReportSerializer,
    DefectReturnReportSerializer,
    SampleTakeReportSerializer
)

from Working.api.permissions import (
    IsAppUser,
    IsAdminOrManager,
    IsPremiumAdmin,
    IsProductionDashboardViewer,
    IsBasicWorker,
    IsFinishingWorker,
    IsKcsWorker,
    IsCutWorker,
    IsFinishingTicketCreator,
    DenyTicketMutation,
    IsCutViewAllowed,
    IsProcessViewAllowed,
    IsKcsViewAllowed,
    IsFinishingViewAllowed,
)

class AppUserViewSet(viewsets.ModelViewSet):
    queryset = AppUser.objects.all().order_by('-id')
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['role', 'is_approved']
    
    def get_permissions(self):
        # Only PREMIUM admins can manage accounts (matching manage_accounts_view)
        return [IsPremiumAdmin()]

    def get_queryset(self):
        qs = super().get_queryset()
        if self.request.user and getattr(self.request.user, 'id', None):
            qs = qs.exclude(id=self.request.user.id)
        return qs

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response(
                {"error": "Không thể xóa tài khoản đã có dữ liệu phát sinh. Vui lòng dùng chức năng Khóa tài khoản."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        
    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            return AppUserCreateSerializer
        return AppUserSerializer

class ProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.prefetch_related('colors__sizes').all().order_by('name')
    serializer_class = ProductSerializer
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['name']
    
    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [IsAppUser()]
        return [IsProductionDashboardViewer()]

class ProductColorViewSet(viewsets.ModelViewSet):
    queryset = ProductColor.objects.prefetch_related('sizes').all().order_by('name')
    serializer_class = ProductColorSerializer
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['product', 'name']
    
    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [IsAppUser()]
        return [IsProductionDashboardViewer()]

class ProductSizeViewSet(viewsets.ModelViewSet):
    queryset = ProductSize.objects.all().order_by('name')
    serializer_class = ProductSizeSerializer
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['color', 'name']
    
    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [IsAppUser()]
        return [IsProductionDashboardViewer()]

class CascadeConfigAPIView(APIView):
    """
    API endpoint cung cấp danh mục phân cấp Mã hàng -> Màu sắc cho React.
    Giúp giao diện nạp toàn bộ tùy chọn chỉ trong 1 request duy nhất.
    """
    permission_classes = [IsAppUser]

    def get(self, request):
        products = Product.objects.prefetch_related('colors').all().order_by('name')
        cascade = {}
        product_list = []
        for p in products:
            colors_sorted = sorted(p.colors.all(), key=lambda c: c.name)
            cascade[p.name] = [c.name for c in colors_sorted]
            product_list.append({
                'id': p.id,
                'name': p.name,
                'colors': [{'id': c.id, 'name': c.name, 'quantity': c.quantity} for c in colors_sorted]
            })
        return Response({
            'cascade': cascade,
            'products': product_list
        })


def _parse_api_date_range(request):
    start_date = request.query_params.get('start_date')
    end_date = request.query_params.get('end_date')
    try:
        return parse_date_range(start_date, end_date, strict=True)
    except ValueError:
        raise ValidationError({'detail': 'Định dạng ngày không hợp lệ (YYYY-MM-DD).'})


def _clean_query_list(query_params, key):
    return clean_query_list(query_params, key)


STAGE_BASE_FILTER_SPECS = {
    'nguoi_nhap_name': {'param': 'nguoi_nhap_name', 'lookup': 'nguoi_nhap__name__in', 'field': 'nguoi_nhap__name'},
    'ma_hang': {'param': 'ma_hang', 'lookup': 'ma_hang__in', 'field': 'ma_hang'},
    'mau': {'param': 'mau', 'lookup': 'mau__in', 'field': 'mau'},
}

STAGE_TEAM_FILTER_SPECS = {
    **STAGE_BASE_FILTER_SPECS,
    'xuong': {'param': 'xuong', 'lookup': 'xuong__in', 'field': 'xuong', 'is_int': True},
    'to': {'param': 'to', 'lookup': 'to__in', 'field': 'to', 'is_int': True},
}


def _parse_receive_payload(request):
    raw_qty = request.data.get('quantity')
    if isinstance(raw_qty, bool) or (isinstance(raw_qty, float) and not raw_qty.is_integer()):
        return None, None, None, Response({'error': 'Số lượng không hợp lệ.'}, status=status.HTTP_400_BAD_REQUEST)
    try:
        quantity = int(raw_qty)
    except (TypeError, ValueError):
        return None, None, None, Response({'error': 'Số lượng không hợp lệ.'}, status=status.HTTP_400_BAD_REQUEST)
    if quantity <= 0:
        return None, None, None, Response({'error': 'Số lượng phải lớn hơn 0.'}, status=status.HTTP_400_BAD_REQUEST)

    ngay_nhan_str = request.data.get('ngay_nhan')
    ngay_nhan = datetime.date.today()
    if ngay_nhan_str:
        try:
            ngay_nhan = datetime.date.fromisoformat(str(ngay_nhan_str).strip())
        except (ValueError, TypeError):
            return None, None, None, Response({'error': 'Ngày nhận không hợp lệ (YYYY-MM-DD).'}, status=status.HTTP_400_BAD_REQUEST)

    raw_ghi_chu = request.data.get('ghi_chu', '')
    ghi_chu = '' if raw_ghi_chu is None else str(raw_ghi_chu).strip()
    if len(ghi_chu) > 255:
        return None, None, None, Response({'error': 'Ghi chú không được vượt quá 255 ký tự.'}, status=status.HTTP_400_BAD_REQUEST)

    return quantity, ngay_nhan, ghi_chu, None

class BaseTrackingViewSet(viewsets.ModelViewSet):
    """
    Base ViewSet cho các báo cáo quy trình
    - Tự động gán nguoi_nhap từ token/session (chống client giả mạo owner).
    - Phân quyền theo vai trò (view_permission_class, create_permission_class, IsOwnerOrAdmin).
    - Cô lập danh sách theo người dùng: Công nhân chỉ thấy bản ghi của chính mình.
      Quản lý (PREMIUM, QUAN_LY) và Kế toán (KE_TOAN xem Dashboard) thấy toàn bộ bản ghi.
    """
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filter_specs = {}
    
    def perform_create(self, serializer):
        serializer.save(nguoi_nhap=self.request.user)

    def get_permissions(self):
        if getattr(self, 'action', None) == 'receive':
            return [IsFinishingWorker()]
        if self.action in ['list', 'retrieve', 'filter_options']:
            return [self.view_permission_class()]
        elif self.action == 'create':
            return [self.create_permission_class()]
        else:
            # Chỉ PREMIUM và QUAN_LY mới có quyền sửa/xóa dữ liệu đã nhập
            return [self.modify_permission_class()]
            
    def create_permission_class(self):
        return IsAppUser()

    def view_permission_class(self):
        return IsAppUser()

    def modify_permission_class(self):
        return IsAdminOrManager()

    def _build_base_queryset(self):
        qs = super().get_queryset()
        user = self.request.user

        # Scoping based on role:
        # PREMIUM, QUAN_LY, and KE_TOAN (dashboard viewers) see all records.
        # Worker roles only see their own records.
        if not (user and hasattr(user, 'role') and user.role in ['PREMIUM', 'QUAN_LY', 'KE_TOAN']):
            qs = qs.filter(nguoi_nhap=user)

        start_dt, end_dt = _parse_api_date_range(self.request)
        if start_dt:
            qs = qs.filter(created_at__gte=start_dt)
        if end_dt:
            qs = qs.filter(created_at__lte=end_dt)
        return qs

    def get_queryset(self):
        qs = self._build_base_queryset()
        for spec in self.filter_specs.values():
            raw_vals = clean_query_list(self.request.query_params, spec['param'])
            if not raw_vals:
                continue
            vals = parse_int_list(raw_vals) if spec.get('is_int') else raw_vals
            if vals:
                qs = qs.filter(**{spec['lookup']: vals})
        return qs

    @action(detail=False, methods=['get'], url_path='filter-options')
    def filter_options(self, request):
        base_qs = self._build_base_queryset()
        columns = get_cascade_filter_options(base_qs, self.filter_specs, request.query_params)
        return Response({'columns': columns})

    def get_serializer_context(self):
        context = super().get_serializer_context()
        if self.request.query_params.get('with_totals') in ['true', '1', 'True']:
            context['with_totals'] = True
            context['cumulative_map'] = self.get_cumulative_map()
            context['color_map'] = self.get_color_map()
            if hasattr(self, 'get_extra_context'):
                context.update(self.get_extra_context())
        return context

    def get_cumulative_map(self):
        return {}

    def get_color_map(self):
        return {(c.product.name, c.name): c.quantity for c in ProductColor.objects.select_related('product').all()}

class CutReportViewSet(BaseTrackingViewSet):
    queryset = CutReport.objects.all().select_related('nguoi_nhap').order_by('-created_at')
    serializer_class = CutReportSerializer
    filterset_fields = ['ngay_lam_viec']
    filter_specs = STAGE_BASE_FILTER_SPECS
    
    def create_permission_class(self):
        return IsCutWorker()

    def view_permission_class(self):
        return IsCutViewAllowed()

    def get_cumulative_map(self):
        return calculate_cumulative_totals_cut()

class ProcessReportViewSet(BaseTrackingViewSet):
    queryset = ProcessReport.objects.all().select_related('nguoi_nhap').order_by('-created_at')
    serializer_class = ProcessReportSerializer
    filterset_fields = ['ngay_lam_viec']
    filter_specs = STAGE_TEAM_FILTER_SPECS
    
    def create_permission_class(self):
        return IsBasicWorker()

    def view_permission_class(self):
        return IsProcessViewAllowed()

    def get_cumulative_map(self):
        return calculate_cumulative_totals_prod()

class KcsReportViewSet(BaseTrackingViewSet):
    queryset = KcsReport.objects.all().select_related('nguoi_nhap').order_by('-created_at')
    serializer_class = KcsReportSerializer
    filterset_fields = ['ngay_lam_viec']
    filter_specs = STAGE_TEAM_FILTER_SPECS
    
    def create_permission_class(self):
        return IsKcsWorker()

    def view_permission_class(self):
        return IsKcsViewAllowed()

    def get_cumulative_map(self):
        return calculate_cumulative_totals_kcs()

class FinishingReportViewSet(BaseTrackingViewSet):
    queryset = FinishingReport.objects.all().select_related('nguoi_nhap').order_by('-created_at')
    serializer_class = FinishingReportSerializer
    filterset_fields = ['ngay_lam_viec']
    filter_specs = STAGE_BASE_FILTER_SPECS
    
    def create_permission_class(self):
        return IsFinishingWorker()

    def view_permission_class(self):
        return IsFinishingViewAllowed()

    def get_cumulative_map(self):
        return calculate_cumulative_totals_finishing()

    def get_extra_context(self):
        prod_nhap_totals = ProcessReport.objects.values('ma_hang', 'mau').annotate(
            total_nhap=Sum('nhap_hoan_thien')
        )
        return {
            'prod_nhap_totals_map': {(row['ma_hang'], row['mau']): row['total_nhap'] for row in prod_nhap_totals}
        }

class DefectReturnReportViewSet(BaseTrackingViewSet):
    queryset = DefectReturnReport.objects.all().select_related('nguoi_nhap').prefetch_related('receive_logs', 'receive_logs__nguoi_nhap').order_by('-created_at')
    serializer_class = DefectReturnReportSerializer
    filterset_fields = ['ngay_tra', 'ma_hang', 'mau', 'xuong', 'to']
    
    def create_permission_class(self):
        return IsFinishingTicketCreator()

    def view_permission_class(self):
        return IsFinishingWorker()

    def modify_permission_class(self):
        return DenyTicketMutation()

    def get_queryset(self):
        # Báo cáo ngoại lệ xem chung theo bộ phận Hoàn thiện (không lọc theo từng cá nhân)
        qs = super(BaseTrackingViewSet, self).get_queryset()
        
        # Lọc theo trạng thái đang treo nếu có cờ is_pending
        is_pending = self.request.query_params.get('is_pending')
        if is_pending in ['true', '1', 'True']:
            qs = qs.filter(so_luong_tra__gt=F('so_luong_nhan_lai'))
        elif is_pending in ['false', '0', 'False']:
            qs = qs.filter(so_luong_tra__lte=F('so_luong_nhan_lai'))
            
        start_dt, end_dt = _parse_api_date_range(self.request)
        if start_dt:
            qs = qs.filter(created_at__gte=start_dt)
        if end_dt:
            qs = qs.filter(created_at__lte=end_dt)
        return qs

    @action(detail=True, methods=['post'], permission_classes=[IsFinishingWorker])
    def receive(self, request, pk=None):
        quantity, ngay_nhan, ghi_chu, err_resp = _parse_receive_payload(request)
        if err_resp is not None:
            return err_resp

        with transaction.atomic():
            try:
                report = DefectReturnReport.objects.select_for_update().get(pk=pk)
            except DefectReturnReport.DoesNotExist:
                return Response({'error': 'Phiếu trả hàng lỗi không tồn tại.'}, status=status.HTTP_404_NOT_FOUND)

            self.check_object_permissions(request, report)

            so_luong_treo = max(0, report.so_luong_tra - report.so_luong_nhan_lai)
            if quantity > so_luong_treo:
                return Response({'error': f'Số lượng nhận lại vượt quá số lượng treo ({so_luong_treo}).'}, status=status.HTTP_400_BAD_REQUEST)
                
            # Update report
            report.so_luong_nhan_lai += quantity
            report.save(update_fields=['so_luong_nhan_lai', 'updated_at'])
            
            # Create log
            DefectReceiveLog.objects.create(
                report=report,
                ngay_nhan=ngay_nhan,
                so_luong=quantity,
                nguoi_nhap=request.user,
                ghi_chu=ghi_chu
            )
            
            return Response({
                'status': 'success',
                'so_luong_nhan_lai': report.so_luong_nhan_lai,
                'so_luong_treo': max(0, report.so_luong_tra - report.so_luong_nhan_lai)
            })

class SampleTakeReportViewSet(BaseTrackingViewSet):
    queryset = SampleTakeReport.objects.all().select_related('nguoi_nhap').prefetch_related('receive_logs', 'receive_logs__nguoi_nhap').order_by('-created_at')
    serializer_class = SampleTakeReportSerializer
    filterset_fields = ['ngay_lay', 'ma_hang', 'mau', 'nguoi_lay']
    
    def create_permission_class(self):
        return IsFinishingTicketCreator()

    def view_permission_class(self):
        return IsFinishingWorker()

    def modify_permission_class(self):
        return DenyTicketMutation()

    def get_queryset(self):
        # Báo cáo ngoại lệ xem chung theo bộ phận Hoàn thiện (không lọc theo từng cá nhân)
        qs = super(BaseTrackingViewSet, self).get_queryset()
        
        # Lọc theo trạng thái đang treo nếu có cờ is_pending
        is_pending = self.request.query_params.get('is_pending')
        if is_pending in ['true', '1', 'True']:
            qs = qs.filter(so_luong_lay__gt=F('so_luong_nhan_lai'))
        elif is_pending in ['false', '0', 'False']:
            qs = qs.filter(so_luong_lay__lte=F('so_luong_nhan_lai'))
            
        start_dt, end_dt = _parse_api_date_range(self.request)
        if start_dt:
            qs = qs.filter(created_at__gte=start_dt)
        if end_dt:
            qs = qs.filter(created_at__lte=end_dt)
        return qs

    @action(detail=True, methods=['post'], permission_classes=[IsFinishingWorker])
    def receive(self, request, pk=None):
        quantity, ngay_nhan, ghi_chu, err_resp = _parse_receive_payload(request)
        if err_resp is not None:
            return err_resp

        with transaction.atomic():
            try:
                report = SampleTakeReport.objects.select_for_update().get(pk=pk)
            except SampleTakeReport.DoesNotExist:
                return Response({'error': 'Phiếu lấy hàng mẫu không tồn tại.'}, status=status.HTTP_404_NOT_FOUND)

            self.check_object_permissions(request, report)

            so_luong_treo = max(0, report.so_luong_lay - report.so_luong_nhan_lai)
            if quantity > so_luong_treo:
                return Response({'error': f'Số lượng nhận lại vượt quá số lượng treo ({so_luong_treo}).'}, status=status.HTTP_400_BAD_REQUEST)
                
            # Update report
            report.so_luong_nhan_lai += quantity
            report.save(update_fields=['so_luong_nhan_lai', 'updated_at'])
            
            # Create log
            SampleReceiveLog.objects.create(
                report=report,
                ngay_nhan=ngay_nhan,
                so_luong=quantity,
                nguoi_nhap=request.user,
                ghi_chu=ghi_chu
            )
            
            return Response({
                'status': 'success',
                'so_luong_nhan_lai': report.so_luong_nhan_lai,
                'so_luong_treo': max(0, report.so_luong_lay - report.so_luong_nhan_lai)
            })

class DashboardCutAPIView(APIView):
    permission_classes = [IsProductionDashboardViewer]
    
    def get(self, request):
        start_dt, end_dt = _parse_api_date_range(request)
        data = get_cut_dashboard_data(
            start_date=start_dt,
            end_date=end_dt,
            nguoi_nhap_names=_clean_query_list(request.query_params, 'nguoi_nhap_name'),
            ma_hangs=_clean_query_list(request.query_params, 'ma_hang'),
            maus=_clean_query_list(request.query_params, 'mau')
        )
        return Response(data)

class DashboardProcessAPIView(APIView):
    permission_classes = [IsProductionDashboardViewer]
    
    def get(self, request):
        start_dt, end_dt = _parse_api_date_range(request)
        data = get_process_dashboard_data(
            start_date=start_dt,
            end_date=end_dt,
            nguoi_nhap_names=_clean_query_list(request.query_params, 'nguoi_nhap_name'),
            ma_hangs=_clean_query_list(request.query_params, 'ma_hang'),
            maus=_clean_query_list(request.query_params, 'mau'),
            xuongs=_clean_query_list(request.query_params, 'xuong'),
            tos=_clean_query_list(request.query_params, 'to'),
        )
        return Response(data)

class DashboardKcsAPIView(APIView):
    permission_classes = [IsProductionDashboardViewer]
    
    def get(self, request):
        start_dt, end_dt = _parse_api_date_range(request)
        data = get_kcs_dashboard_data(
            start_date=start_dt,
            end_date=end_dt,
            nguoi_nhap_names=_clean_query_list(request.query_params, 'nguoi_nhap_name'),
            ma_hangs=_clean_query_list(request.query_params, 'ma_hang'),
            maus=_clean_query_list(request.query_params, 'mau'),
            xuongs=_clean_query_list(request.query_params, 'xuong'),
            tos=_clean_query_list(request.query_params, 'to'),
        )
        return Response(data)

class DashboardFinishingAPIView(APIView):
    permission_classes = [IsProductionDashboardViewer]
    
    def get(self, request):
        start_dt, end_dt = _parse_api_date_range(request)
        data = get_finishing_dashboard_data(
            start_date=start_dt,
            end_date=end_dt,
            nguoi_nhap_names=_clean_query_list(request.query_params, 'nguoi_nhap_name'),
            ma_hangs=_clean_query_list(request.query_params, 'ma_hang'),
            maus=_clean_query_list(request.query_params, 'mau')
        )
        return Response(data)

class DashboardTrackingAPIView(APIView):
    permission_classes = [IsProductionDashboardViewer]
    
    def get(self, request):
        ma_hangs = _clean_query_list(request.query_params, 'ma_hang')
        maus = _clean_query_list(request.query_params, 'mau')
            
        data = get_tracking_dashboard_data(
            filter_ma_hang=ma_hangs if ma_hangs else None,
            filter_mau=maus if maus else None
        )
        return Response(data)


class DashboardTrackingFilterOptionsAPIView(APIView):
    permission_classes = [IsProductionDashboardViewer]

    def get(self, request):
        selected_ma_hang = _clean_query_list(request.query_params, 'ma_hang')
        selected_mau = _clean_query_list(request.query_params, 'mau')

        all_products = Product.objects.prefetch_related('colors').all()
        if selected_mau:
            opt_ma_hang = [p.name for p in all_products if any(c.name in selected_mau for c in p.colors.all())]
        else:
            opt_ma_hang = [p.name for p in all_products]

        if selected_ma_hang:
            opt_mau = [
                c.name
                for p in all_products
                if p.name in selected_ma_hang
                for c in p.colors.all()
            ]
        else:
            opt_mau = [c.name for p in all_products for c in p.colors.all()]

        return Response({
            'columns': {
                'ma_hang': {
                    'options': clean_filter_options(opt_ma_hang),
                    'selected': selected_ma_hang,
                },
                'mau': {
                    'options': clean_filter_options(opt_mau),
                    'selected': selected_mau,
                },
            }
        })


class TrackingExportExcelAPIView(APIView):
    permission_classes = [IsProductionDashboardViewer]

    def get(self, request):
        ma_hangs = _clean_query_list(request.query_params, 'ma_hang') or _clean_query_list(
            request.query_params, 'tracking_filter_ma_hang'
        )
        maus = _clean_query_list(request.query_params, 'mau') or _clean_query_list(
            request.query_params, 'tracking_filter_mau'
        )
        wb = build_tracking_workbook(ma_hangs=ma_hangs, maus=maus)
        return workbook_to_response(wb, 'tracking_data.xlsx')


def _export_stage_excel(request, builder, filename, pass_user=True, with_team=False):
    start_dt, end_dt = _parse_api_date_range(request)
    ma_hangs = _clean_query_list(request.query_params, 'ma_hang')
    maus = _clean_query_list(request.query_params, 'mau')
    nguoi_nhap_names = _clean_query_list(request.query_params, 'nguoi_nhap_name')
    kwargs = dict(
        start_dt=start_dt,
        end_dt=end_dt,
        ma_hangs=ma_hangs,
        maus=maus,
        nguoi_nhap_names=nguoi_nhap_names,
    )
    if with_team:
        kwargs['xuongs'] = _clean_query_list(request.query_params, 'xuong')
        kwargs['tos'] = _clean_query_list(request.query_params, 'to')
    if pass_user:
        kwargs['user'] = request.user
    wb = builder(**kwargs)
    return workbook_to_response(wb, filename)


class CutExportExcelAPIView(APIView):
    permission_classes = [IsCutViewAllowed]

    def get(self, request):
        return _export_stage_excel(request, build_cut_workbook, 'DuLieuCat.xlsx', pass_user=True)


class ProcessExportExcelAPIView(APIView):
    permission_classes = [IsProductionDashboardViewer]

    def get(self, request):
        return _export_stage_excel(request, build_process_workbook, 'DuLieuSanXuat.xlsx', pass_user=False, with_team=True)


class KcsExportExcelAPIView(APIView):
    permission_classes = [IsKcsViewAllowed]

    def get(self, request):
        return _export_stage_excel(request, build_kcs_workbook, 'DuLieuKCS.xlsx', pass_user=True, with_team=True)


class FinishingExportExcelAPIView(APIView):
    permission_classes = [IsFinishingViewAllowed]

    def get(self, request):
        return _export_stage_excel(request, build_finishing_workbook, 'DuLieuHoanThien.xlsx', pass_user=True)
