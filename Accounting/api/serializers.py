from rest_framework import serializers
from Accounting.models import ProductPrice, ExportReport, PaymentReport
from Working.models import ProductColor

class ProductPriceSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product_color.product.name', read_only=True)
    color_name = serializers.CharField(source='product_color.name', read_only=True)
    quantity = serializers.IntegerField(source='product_color.quantity', read_only=True)
    updated_by_name = serializers.CharField(source='updated_by.name', read_only=True)

    class Meta:
        model = ProductPrice
        fields = [
            'id', 'product_color', 'product_name', 'color_name', 'quantity',
            'don_gia', 'gia_cm', 'updated_by', 'updated_by_name', 'updated_at'
        ]
        read_only_fields = ['updated_by', 'updated_at']

    def create(self, validated_data):
        validated_data['updated_by'] = self.context['request'].user
        return super().create(validated_data)

    def update(self, instance, validated_data):
        user = self.context['request'].user
        validated_data['updated_by'] = user
        return super().update(instance, validated_data)


class ExportReportSerializer(serializers.ModelSerializer):
    nguoi_nhap_name = serializers.CharField(source='nguoi_nhap.name', read_only=True)
    so_luong_xuat = serializers.IntegerField(
        required=True,
        min_value=1,
        error_messages={'min_value': 'Số lượng xuất phải lớn hơn 0.', 'required': 'Vui lòng nhập số lượng xuất.'},
    )
    don_gia = serializers.IntegerField(required=False, min_value=0)

    class Meta:
        model = ExportReport
        fields = [
            'id', 'ngay_xuat', 'ma_hang', 'mau', 'so_luong_xuat', 
            'don_gia', 'thanh_tien', 'ghi_chu', 'nguoi_nhap', 'nguoi_nhap_name', 
            'created_at', 'updated_at'
        ]
        read_only_fields = ['thanh_tien', 'nguoi_nhap', 'created_at', 'updated_at']

    def create(self, validated_data):
        user = self.context['request'].user
        validated_data['nguoi_nhap'] = user
        if validated_data.get('don_gia') is None:
            price_obj = ProductPrice.objects.filter(
                product_color__product__name=validated_data.get('ma_hang'),
                product_color__name=validated_data.get('mau'),
            ).first()
            validated_data['don_gia'] = price_obj.don_gia if price_obj else 0
        validated_data['thanh_tien'] = (validated_data.get('so_luong_xuat') or 0) * (validated_data.get('don_gia') or 0)
        return super().create(validated_data)

    def update(self, instance, validated_data):
        if 'don_gia' not in validated_data and ('ma_hang' in validated_data or 'mau' in validated_data):
            target_ma_hang = validated_data.get('ma_hang', instance.ma_hang)
            target_mau = validated_data.get('mau', instance.mau)
            price_obj = ProductPrice.objects.filter(
                product_color__product__name=target_ma_hang,
                product_color__name=target_mau,
            ).first()
            validated_data['don_gia'] = price_obj.don_gia if price_obj else 0
        instance = super().update(instance, validated_data)
        instance.thanh_tien = (instance.so_luong_xuat or 0) * (instance.don_gia or 0)
        instance.save(update_fields=['thanh_tien', 'updated_at'])
        return instance


class PaymentReportSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product_color.product.name', read_only=True)
    color_name = serializers.CharField(source='product_color.name', read_only=True)
    nguoi_nhap_name = serializers.CharField(source='nguoi_nhap.name', read_only=True)
    so_tien = serializers.IntegerField(
        required=True,
        min_value=1,
        error_messages={'min_value': 'Số tiền thanh toán phải lớn hơn 0.', 'required': 'Vui lòng nhập số tiền thanh toán.'},
    )

    class Meta:
        model = PaymentReport
        fields = [
            'id', 'ngay_thanh_toan', 'product_color', 'product_name', 'color_name',
            'so_tien', 'ghi_chu', 'nguoi_nhap', 'nguoi_nhap_name',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['nguoi_nhap', 'created_at', 'updated_at']

    def create(self, validated_data):
        user = self.context['request'].user
        validated_data['nguoi_nhap'] = user
        return super().create(validated_data)
