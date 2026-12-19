from rest_framework import serializers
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

class AppUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = AppUser
        fields = ['id', 'name', 'account', 'role', 'is_approved']
        read_only_fields = ['account', 'role'] # To avoid basic users modifying these

class AppUserCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = AppUser
        fields = ['id', 'name', 'account', 'password', 'role', 'is_approved']
        extra_kwargs = {
            'password': {'write_only': True, 'required': False}
        }

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if self.instance is None and not attrs.get('password'):
            raise serializers.ValidationError({'password': 'Vui lòng nhập mật khẩu.'})
        return attrs

    def update(self, instance, validated_data):
        if 'password' in validated_data and not validated_data['password']:
            validated_data.pop('password')
        return super().update(instance, validated_data)

class ProductSizeSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductSize
        fields = ['id', 'color', 'name']

class ProductColorSerializer(serializers.ModelSerializer):
    sizes = ProductSizeSerializer(many=True, read_only=True)
    
    class Meta:
        model = ProductColor
        fields = ['id', 'product', 'name', 'quantity', 'sizes']

class ProductSerializer(serializers.ModelSerializer):
    colors = ProductColorSerializer(many=True, read_only=True)

    class Meta:
        model = Product
        fields = ['id', 'name', 'colors']

class ProductColorValidationMixin:
    """
    Mixin kiểm tra tính hợp lệ của cặp (ma_hang, mau).
    - ma_hang bắt buộc phải tồn tại trong bảng Product.
    - mau bắt buộc phải là màu sắc đã cấu hình thuộc về ma_hang đó trong bảng ProductColor.
    Bảo toàn 100% logic nghiệp vụ của Django clean() trong ProcessForm, CutForm, etc.
    """
    def validate(self, attrs):
        attrs = super().validate(attrs)
        
        # Lấy ma_hang và mau từ payload attrs, hoặc từ instance nếu partial update (PATCH)
        ma_hang = attrs.get('ma_hang')
        if ma_hang is None and self.instance:
            ma_hang = self.instance.ma_hang

        mau = attrs.get('mau')
        if mau is None and self.instance:
            mau = self.instance.mau

        if ma_hang is not None:
            product = Product.objects.filter(name=ma_hang).first()
            if not product:
                raise serializers.ValidationError({'ma_hang': f"Mã hàng '{ma_hang}' không tồn tại."})
            
            if mau is not None:
                if not ProductColor.objects.filter(product=product, name=mau).exists():
                    raise serializers.ValidationError({'mau': f"Màu '{mau}' không thuộc mã hàng '{ma_hang}'."})

        return attrs


class CutReportSerializer(ProductColorValidationMixin, serializers.ModelSerializer):
    nguoi_nhap_name = serializers.CharField(source='nguoi_nhap.name', read_only=True)
    cat_chinh = serializers.IntegerField(required=False, min_value=0, default=0)
    cat_lot = serializers.IntegerField(required=False, min_value=0, default=0)
    cat_mex = serializers.IntegerField(required=False, min_value=0, default=0)
    cat_bong = serializers.IntegerField(required=False, min_value=0, default=0)

    class Meta:
        model = CutReport
        fields = [
            'id', 'ngay_lam_viec', 'ma_hang', 'mau', 'size',
            'cat_chinh', 'cat_lot', 'cat_mex', 'cat_bong',
            'nguoi_nhap', 'nguoi_nhap_name', 'created_at', 'updated_at'
        ]
        read_only_fields = ['nguoi_nhap', 'created_at', 'updated_at']

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if self.context.get('with_totals'):
            cumulative_map = self.context.get('cumulative_map', {})
            color_map = self.context.get('color_map', {})
            totals = cumulative_map.get(instance.id, {})
            data['cumulative'] = {
                'cat_chinh': totals.get('cat_chinh', instance.cat_chinh or 0),
                'cat_lot': totals.get('cat_lot', instance.cat_lot or 0),
                'cat_mex': totals.get('cat_mex', instance.cat_mex or 0),
                'cat_bong': totals.get('cat_bong', instance.cat_bong or 0),
            }
            data['tong_don_hang'] = color_map.get((instance.ma_hang, instance.mau), 0)
        return data

class ProcessReportSerializer(ProductColorValidationMixin, serializers.ModelSerializer):
    nguoi_nhap_name = serializers.CharField(source='nguoi_nhap.name', read_only=True)
    xuong = serializers.IntegerField(
        required=True, min_value=1,
        error_messages={'min_value': 'Vui lòng nhập số xưởng khác 0.', 'required': 'Vui lòng nhập số xưởng.'}
    )
    to = serializers.IntegerField(
        required=True, min_value=1,
        error_messages={'min_value': 'Vui lòng nhập số tổ khác 0.', 'required': 'Vui lòng nhập số tổ.'}
    )
    so_luong_ld = serializers.IntegerField(required=False, min_value=0, default=0)
    nhan_btp = serializers.IntegerField(required=False, min_value=0, default=0)
    vao_chuyen = serializers.IntegerField(required=False, min_value=0, default=0)
    giua_chuyen = serializers.IntegerField(required=False, min_value=0, default=0)
    ra_chuyen = serializers.IntegerField(required=False, min_value=0, default=0)
    thu_hoa = serializers.IntegerField(required=False, min_value=0, default=0)
    la_thanh_pham = serializers.IntegerField(required=False, min_value=0, default=0)
    nhap_hoan_thien = serializers.IntegerField(required=False, min_value=0, default=0)

    class Meta:
        model = ProcessReport
        fields = [
            'id', 'ngay_lam_viec', 'xuong', 'to', 'so_luong_ld',
            'ma_hang', 'mau', 'size', 'nhan_btp', 'vao_chuyen',
            'giua_chuyen', 'ra_chuyen', 'thu_hoa', 'la_thanh_pham', 'nhap_hoan_thien',
            'nguoi_nhap', 'nguoi_nhap_name', 'created_at', 'updated_at'
        ]
        read_only_fields = ['nguoi_nhap', 'created_at', 'updated_at']

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if self.context.get('with_totals'):
            cumulative_map = self.context.get('cumulative_map', {})
            color_map = self.context.get('color_map', {})
            totals = cumulative_map.get(instance.id, {})
            data['cumulative'] = {
                'nhan_btp': totals.get('nhan_btp', instance.nhan_btp or 0),
                'vao_chuyen': totals.get('vao_chuyen', instance.vao_chuyen or 0),
                'giua_chuyen': totals.get('giua_chuyen', instance.giua_chuyen or 0),
                'ra_chuyen': totals.get('ra_chuyen', instance.ra_chuyen or 0),
                'thu_hoa': totals.get('thu_hoa', instance.thu_hoa or 0),
                'la_thanh_pham': totals.get('la_thanh_pham', instance.la_thanh_pham or 0),
                'nhap_hoan_thien': totals.get('nhap_hoan_thien', instance.nhap_hoan_thien or 0),
            }
            data['tong_don_hang'] = color_map.get((instance.ma_hang, instance.mau), 0)
        return data

class KcsReportSerializer(ProductColorValidationMixin, serializers.ModelSerializer):
    nguoi_nhap_name = serializers.CharField(source='nguoi_nhap.name', read_only=True)
    xuong = serializers.IntegerField(
        required=True, min_value=1,
        error_messages={'min_value': 'Vui lòng nhập số xưởng khác 0.', 'required': 'Vui lòng nhập số xưởng.'}
    )
    to = serializers.IntegerField(
        required=True, min_value=1,
        error_messages={'min_value': 'Vui lòng nhập số tổ khác 0.', 'required': 'Vui lòng nhập số tổ.'}
    )
    qua_tay = serializers.IntegerField(required=False, min_value=0, default=0)
    dat = serializers.IntegerField(required=False, min_value=0, default=0)
    loi = serializers.IntegerField(required=False, min_value=0, default=0)
    tong_dat = serializers.IntegerField(required=False, min_value=0, default=0)

    class Meta:
        model = KcsReport
        fields = [
            'id', 'ngay_lam_viec', 'xuong', 'to', 'ma_hang', 'mau', 'size',
            'qua_tay', 'dat', 'loi', 'tong_dat',
            'nguoi_nhap', 'nguoi_nhap_name', 'created_at', 'updated_at'
        ]
        read_only_fields = ['nguoi_nhap', 'created_at', 'updated_at']

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if self.context.get('with_totals'):
            cumulative_map = self.context.get('cumulative_map', {})
            color_map = self.context.get('color_map', {})
            totals = cumulative_map.get(instance.id, {})
            data['cumulative'] = {
                'qua_tay': totals.get('qua_tay', instance.qua_tay or 0),
                'dat': totals.get('dat', instance.dat or 0),
                'loi': totals.get('loi', instance.loi or 0),
                'tong_dat': totals.get('tong_dat', instance.tong_dat or 0),
            }
            data['tong_don_hang'] = color_map.get((instance.ma_hang, instance.mau), 0)
        return data

class FinishingReportSerializer(ProductColorValidationMixin, serializers.ModelSerializer):
    nguoi_nhap_name = serializers.CharField(source='nguoi_nhap.name', read_only=True)
    the_bai = serializers.IntegerField(required=False, min_value=0, default=0)
    gap_hang = serializers.IntegerField(required=False, min_value=0, default=0)
    treo_dong_thung = serializers.IntegerField(required=False, min_value=0, default=0)

    class Meta:
        model = FinishingReport
        fields = [
            'id', 'ngay_lam_viec', 'ma_hang', 'mau', 'size',
            'the_bai', 'gap_hang', 'treo_dong_thung',
            'nguoi_nhap', 'nguoi_nhap_name', 'created_at', 'updated_at'
        ]
        read_only_fields = ['nguoi_nhap', 'created_at', 'updated_at']

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if self.context.get('with_totals'):
            cumulative_map = self.context.get('cumulative_map', {})
            color_map = self.context.get('color_map', {})
            prod_nhap_totals_map = self.context.get('prod_nhap_totals_map', {})
            totals = cumulative_map.get(instance.id, {})
            data['cumulative'] = {
                'the_bai': totals.get('the_bai', instance.the_bai or 0),
                'gap_hang': totals.get('gap_hang', instance.gap_hang or 0),
                'treo_dong_thung': totals.get('treo_dong_thung', instance.treo_dong_thung or 0),
            }
            data['tong_don_hang'] = color_map.get((instance.ma_hang, instance.mau), 0)
            data['tong_nhap_hoan_thien'] = prod_nhap_totals_map.get((instance.ma_hang, instance.mau), 0)
        return data

class DefectReceiveLogSerializer(serializers.ModelSerializer):
    nguoi_nhap_name = serializers.CharField(source='nguoi_nhap.name', read_only=True)

    class Meta:
        model = DefectReceiveLog
        fields = ['id', 'report', 'ngay_nhan', 'so_luong', 'nguoi_nhap', 'nguoi_nhap_name', 'ghi_chu', 'created_at']
        read_only_fields = ['nguoi_nhap', 'report', 'created_at']

class DefectReturnReportSerializer(ProductColorValidationMixin, serializers.ModelSerializer):
    nguoi_nhap_name = serializers.CharField(source='nguoi_nhap.name', read_only=True)
    receive_logs = DefectReceiveLogSerializer(many=True, read_only=True)
    so_luong_treo = serializers.ReadOnlyField()
    xuong = serializers.IntegerField(
        required=True, min_value=1,
        error_messages={'min_value': 'Vui lòng nhập số xưởng khác 0.', 'required': 'Vui lòng nhập số xưởng.'}
    )
    to = serializers.IntegerField(
        required=True, min_value=1,
        error_messages={'min_value': 'Vui lòng nhập số tổ khác 0.', 'required': 'Vui lòng nhập số tổ.'}
    )
    so_luong_tra = serializers.IntegerField(
        required=True, min_value=1,
        error_messages={'min_value': 'Vui lòng nhập số lượng khác 0.', 'required': 'Vui lòng nhập số lượng trả.'}
    )

    class Meta:
        model = DefectReturnReport
        fields = [
            'id', 'ngay_tra', 'ma_hang', 'mau', 'xuong', 'to',
            'so_luong_tra', 'so_luong_nhan_lai', 'so_luong_treo',
            'nguoi_nhap', 'nguoi_nhap_name', 'created_at', 'updated_at',
            'receive_logs'
        ]
        read_only_fields = ['nguoi_nhap', 'so_luong_nhan_lai', 'created_at', 'updated_at']

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if self.instance is not None:
            so_luong_tra = attrs.get('so_luong_tra', self.instance.so_luong_tra)
            if so_luong_tra < self.instance.so_luong_nhan_lai:
                raise serializers.ValidationError({
                    'so_luong_tra': f'Số lượng trả không thể nhỏ hơn số lượng đã nhận lại ({self.instance.so_luong_nhan_lai}).'
                })
        return attrs

class SampleReceiveLogSerializer(serializers.ModelSerializer):
    nguoi_nhap_name = serializers.CharField(source='nguoi_nhap.name', read_only=True)

    class Meta:
        model = SampleReceiveLog
        fields = ['id', 'report', 'ngay_nhan', 'so_luong', 'nguoi_nhap', 'nguoi_nhap_name', 'ghi_chu', 'created_at']
        read_only_fields = ['nguoi_nhap', 'report', 'created_at']

class SampleTakeReportSerializer(ProductColorValidationMixin, serializers.ModelSerializer):
    nguoi_nhap_name = serializers.CharField(source='nguoi_nhap.name', read_only=True)
    receive_logs = SampleReceiveLogSerializer(many=True, read_only=True)
    so_luong_treo = serializers.ReadOnlyField()
    so_luong_lay = serializers.IntegerField(
        required=True, min_value=1,
        error_messages={'min_value': 'Vui lòng nhập số lượng khác 0.', 'required': 'Vui lòng nhập số lượng lấy.'}
    )
    nguoi_lay = serializers.CharField(required=True, max_length=255)

    class Meta:
        model = SampleTakeReport
        fields = [
            'id', 'ngay_lay', 'ma_hang', 'mau', 'nguoi_lay',
            'so_luong_lay', 'so_luong_nhan_lai', 'so_luong_treo',
            'nguoi_nhap', 'nguoi_nhap_name', 'created_at', 'updated_at',
            'receive_logs'
        ]
        read_only_fields = ['nguoi_nhap', 'so_luong_nhan_lai', 'created_at', 'updated_at']

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if self.instance is not None:
            so_luong_lay = attrs.get('so_luong_lay', self.instance.so_luong_lay)
            if so_luong_lay < self.instance.so_luong_nhan_lai:
                raise serializers.ValidationError({
                    'so_luong_lay': f'Số lượng lấy không thể nhỏ hơn số lượng đã nhận lại ({self.instance.so_luong_nhan_lai}).'
                })
        return attrs

