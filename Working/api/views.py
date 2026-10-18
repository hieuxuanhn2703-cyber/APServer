from rest_framework import viewsets, permissions, status
from rest_framework.views import APIView
from rest_framework.decorators import action
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import OrderingFilter
from django.db import transaction
from django.db.models import Sum, F
import datetime

from Working.services import (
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
    IsProductionDashboardViewer,
    IsBasicWorker,
    IsFinishingWorker,
    IsKcsWorker,
    IsCutWorker,
    IsOwnerOrAdmin,
    IsFinishingTicketCreator,
    IsCutViewAllowed,
    IsProcessViewAllowed,
    IsKcsViewAllowed,
    IsFinishingViewAllowed,
)

class AppUserViewSet(viewsets.ModelViewSet):
    queryset = AppUser.objects.all().order_by('id')
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['role', 'is_approved']
    
    def get_permissions(self):
        # Only Admins and Managers can manage accounts
        return [IsAdminOrManager()]
        
    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            return AppUserCreateSerializer
        return AppUserSerializer

class ProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.all().order_by('name')
    serializer_class = ProductSerializer
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['name']
    
    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [IsAppUser()]
        return [IsAdminOrManager()]

class ProductColorViewSet(viewsets.ModelViewSet):
    queryset = ProductColor.objects.all().order_by('name')
    serializer_class = ProductColorSerializer
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['product', 'name']
    
    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [IsAppUser()]
        return [IsAdminOrManager()]

class ProductSizeViewSet(viewsets.ModelViewSet):
    queryset = ProductSize.objects.all().order_by('name')
    serializer_class = ProductSizeSerializer
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_fields = ['color', 'name']
    
    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [IsAppUser()]
        return [IsAdminOrManager()]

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
            colors = [c.name for c in p.colors.all().order_by('name')]
            cascade[p.name] = colors
            product_list.append({
                'id': p.id,
                'name': p.name,
                'colors': [{'id': c.id, 'name': c.name, 'quantity': c.quantity} for c in p.colors.all().order_by('name')]
            })
        return Response({
            'cascade': cascade,
            'products': product_list
        })

class BaseTrackingViewSet(viewsets.ModelViewSet):
    """
    Base ViewSet cho các báo cáo quy trình
    - Tự động gán nguoi_nhap từ token/session (chống client giả mạo owner).
    - Phân quyền theo vai trò (view_permission_class, create_permission_class, IsOwnerOrAdmin).
    - Cô lập danh sách theo người dùng: Công nhân chỉ thấy bản ghi của chính mình.
      Quản lý (PREMIUM, QUAN_LY) và Kế toán (KE_TOAN xem Dashboard) thấy toàn bộ bản ghi.
    """
    filter_backends = [DjangoFilterBackend, OrderingFilter]
    
    def perform_create(self, serializer):
        serializer.save(nguoi_nhap=self.request.user)

    def get_permissions(self):
        if getattr(self, 'action', None) == 'receive':
            return [IsFinishingWorker()]
        if self.action in ['list', 'retrieve']:
            return [self.view_permission_class()]
        elif self.action == 'create':
            return [self.create_permission_class()]
        else:
            # Update/Delete yêu cầu vai trò có quyền create VÀ là chủ sở hữu hoặc quản lý
            return [self.create_permission_class(), IsOwnerOrAdmin()]
            
    def create_permission_class(self):
        return IsAppUser()

    def view_permission_class(self):
        return IsAppUser()

    def get_queryset(self):
        qs = super().get_queryset()
        user = self.request.user
        
        # Scoping based on role:
        # PREMIUM, QUAN_LY, and KE_TOAN (dashboard viewers) see all records.
        # Worker roles only see their own records.
        if not (user and hasattr(user, 'role') and user.role in ['PREMIUM', 'QUAN_LY', 'KE_TOAN']):
            qs = qs.filter(nguoi_nhap=user)

        start_date = self.request.query_params.get('start_date')
        end_date = self.request.query_params.get('end_date')
        if start_date:
            qs = qs.filter(created_at__gte=start_date)
        if end_date:
            qs = qs.filter(created_at__lte=end_date)
        return qs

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
    filterset_fields = ['ngay_lam_viec', 'ma_hang', 'mau']
    
    def create_permission_class(self):
        return IsCutWorker()

    def view_permission_class(self):
        return IsCutViewAllowed()

    def get_cumulative_map(self):
        return calculate_cumulative_totals_cut()

class ProcessReportViewSet(BaseTrackingViewSet):
    queryset = ProcessReport.objects.all().select_related('nguoi_nhap').order_by('-created_at')
    serializer_class = ProcessReportSerializer
    filterset_fields = ['ngay_lam_viec', 'xuong', 'to', 'ma_hang', 'mau']
    
    def create_permission_class(self):
        return IsBasicWorker()

    def view_permission_class(self):
        return IsProcessViewAllowed()

    def get_cumulative_map(self):
        return calculate_cumulative_totals_prod()

class KcsReportViewSet(BaseTrackingViewSet):
    queryset = KcsReport.objects.all().select_related('nguoi_nhap').order_by('-created_at')
    serializer_class = KcsReportSerializer
    filterset_fields = ['ngay_lam_viec', 'xuong', 'to', 'ma_hang', 'mau']
    
    def create_permission_class(self):
        return IsKcsWorker()

    def view_permission_class(self):
        return IsKcsViewAllowed()

    def get_cumulative_map(self):
        return calculate_cumulative_totals_kcs()

class FinishingReportViewSet(BaseTrackingViewSet):
    queryset = FinishingReport.objects.all().select_related('nguoi_nhap').order_by('-created_at')
    serializer_class = FinishingReportSerializer
    filterset_fields = ['ngay_lam_viec', 'ma_hang', 'mau']
    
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

    def get_queryset(self):
        # Báo cáo ngoại lệ xem chung theo bộ phận Hoàn thiện (không lọc theo từng cá nhân)
        qs = super(BaseTrackingViewSet, self).get_queryset()
        
        # Lọc theo trạng thái đang treo nếu có cờ is_pending
        is_pending = self.request.query_params.get('is_pending')
        if is_pending in ['true', '1', 'True']:
            qs = qs.filter(so_luong_tra__gt=F('so_luong_nhan_lai'))
        elif is_pending in ['false', '0', 'False']:
            qs = qs.filter(so_luong_tra__lte=F('so_luong_nhan_lai'))
            
        start_date = self.request.query_params.get('start_date')
        end_date = self.request.query_params.get('end_date')
        if start_date:
            qs = qs.filter(created_at__gte=start_date)
        if end_date:
            qs = qs.filter(created_at__lte=end_date)
        return qs

    @action(detail=True, methods=['post'], permission_classes=[IsFinishingWorker])
    def receive(self, request, pk=None):
        with transaction.atomic():
            try:
                report = DefectReturnReport.objects.select_for_update().get(pk=pk)
            except DefectReturnReport.DoesNotExist:
                return Response({'error': 'Phiếu trả hàng lỗi không tồn tại.'}, status=status.HTTP_404_NOT_FOUND)

            self.check_object_permissions(request, report)
            
            quantity = request.data.get('quantity')
            ghi_chu = request.data.get('ghi_chu', '')
            ngay_nhan_str = request.data.get('ngay_nhan')
            ngay_nhan = datetime.date.today()
            if ngay_nhan_str:
                try:
                    ngay_nhan = datetime.date.fromisoformat(str(ngay_nhan_str))
                except (ValueError, TypeError):
                    pass
            
            try:
                quantity = int(quantity)
            except (TypeError, ValueError):
                return Response({'error': 'Số lượng không hợp lệ.'}, status=status.HTTP_400_BAD_REQUEST)
                
            if quantity <= 0:
                return Response({'error': 'Số lượng phải lớn hơn 0.'}, status=status.HTTP_400_BAD_REQUEST)
                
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

    def get_queryset(self):
        # Báo cáo ngoại lệ xem chung theo bộ phận Hoàn thiện (không lọc theo từng cá nhân)
        qs = super(BaseTrackingViewSet, self).get_queryset()
        
        # Lọc theo trạng thái đang treo nếu có cờ is_pending
        is_pending = self.request.query_params.get('is_pending')
        if is_pending in ['true', '1', 'True']:
            qs = qs.filter(so_luong_lay__gt=F('so_luong_nhan_lai'))
        elif is_pending in ['false', '0', 'False']:
            qs = qs.filter(so_luong_lay__lte=F('so_luong_nhan_lai'))
            
        start_date = self.request.query_params.get('start_date')
        end_date = self.request.query_params.get('end_date')
        if start_date:
            qs = qs.filter(created_at__gte=start_date)
        if end_date:
            qs = qs.filter(created_at__lte=end_date)
        return qs

    @action(detail=True, methods=['post'], permission_classes=[IsFinishingWorker])
    def receive(self, request, pk=None):
        with transaction.atomic():
            try:
                report = SampleTakeReport.objects.select_for_update().get(pk=pk)
            except SampleTakeReport.DoesNotExist:
                return Response({'error': 'Phiếu lấy hàng mẫu không tồn tại.'}, status=status.HTTP_404_NOT_FOUND)

            self.check_object_permissions(request, report)
            
            quantity = request.data.get('quantity')
            ghi_chu = request.data.get('ghi_chu', '')
            ngay_nhan_str = request.data.get('ngay_nhan')
            ngay_nhan = datetime.date.today()
            if ngay_nhan_str:
                try:
                    ngay_nhan = datetime.date.fromisoformat(str(ngay_nhan_str))
                except (ValueError, TypeError):
                    pass
            
            try:
                quantity = int(quantity)
            except (TypeError, ValueError):
                return Response({'error': 'Số lượng không hợp lệ.'}, status=status.HTTP_400_BAD_REQUEST)
                
            if quantity <= 0:
                return Response({'error': 'Số lượng phải lớn hơn 0.'}, status=status.HTTP_400_BAD_REQUEST)
                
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
        data = get_cut_dashboard_data(
            start_date=request.query_params.get('start_date'),
            end_date=request.query_params.get('end_date'),
            ma_hangs=request.query_params.getlist('ma_hang'),
            maus=request.query_params.getlist('mau')
        )
        return Response(data)

class DashboardProcessAPIView(APIView):
    permission_classes = [IsProductionDashboardViewer]
    
    def get(self, request):
        data = get_process_dashboard_data(
            start_date=request.query_params.get('start_date'),
            end_date=request.query_params.get('end_date'),
            ma_hangs=request.query_params.getlist('ma_hang'),
            maus=request.query_params.getlist('mau')
        )
        return Response(data)

class DashboardKcsAPIView(APIView):
    permission_classes = [IsProductionDashboardViewer]
    
    def get(self, request):
        data = get_kcs_dashboard_data(
            start_date=request.query_params.get('start_date'),
            end_date=request.query_params.get('end_date'),
            ma_hangs=request.query_params.getlist('ma_hang'),
            maus=request.query_params.getlist('mau')
        )
        return Response(data)

class DashboardFinishingAPIView(APIView):
    permission_classes = [IsProductionDashboardViewer]
    
    def get(self, request):
        data = get_finishing_dashboard_data(
            start_date=request.query_params.get('start_date'),
            end_date=request.query_params.get('end_date'),
            ma_hangs=request.query_params.getlist('ma_hang'),
            maus=request.query_params.getlist('mau')
        )
        return Response(data)

class DashboardTrackingAPIView(APIView):
    permission_classes = [IsProductionDashboardViewer]
    
    def get(self, request):
        ma_hangs = request.query_params.getlist('ma_hang')
        if not ma_hangs and request.query_params.get('ma_hang'):
            ma_hangs = [request.query_params.get('ma_hang')]
            
        maus = request.query_params.getlist('mau')
        if not maus and request.query_params.get('mau'):
            maus = [request.query_params.get('mau')]
            
        data = get_tracking_dashboard_data(
            filter_ma_hang=ma_hangs if ma_hangs else None,
            filter_mau=maus if maus else None
        )
        return Response(data)
