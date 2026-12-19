import math
from rest_framework import serializers
from Inventory.models import MaterialReceipt, MaterialIssue
from Working.models import AppUser

class AppUserBasicSerializer(serializers.ModelSerializer):
    class Meta:
        model = AppUser
        fields = ['id', 'name', 'account']


def _validate_inventory_quantity(don_vi, so_luong):
    if so_luong is None:
        raise serializers.ValidationError({"so_luong": "Số lượng phải lớn hơn 0."})
    val = float(so_luong)
    if not math.isfinite(val) or val <= 0:
        raise serializers.ValidationError({"so_luong": "Số lượng phải là số hữu hạn lớn hơn 0."})
    if don_vi == "chiếc" and not val.is_integer():
        raise serializers.ValidationError({"so_luong": "Số lượng phải là số nguyên khi đơn vị là 'chiếc'."})


class MaterialReceiptSerializer(serializers.ModelSerializer):
    nguoi_nhap = AppUserBasicSerializer(read_only=True)
    
    class Meta:
        model = MaterialReceipt
        fields = [
            'id', 'ngay_nhap', 'ma_hang', 'mau', 'ten_vat_tu', 
            'so_luong_kien', 'so_luong', 'don_vi', 'nguoi_nhap', 
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at', 'nguoi_nhap']

    def validate(self, data):
        # Fallback to instance values on PATCH and validate positive finite quantity + integer when don_vi == 'chiếc'
        don_vi = data.get('don_vi', self.instance.don_vi if self.instance else 'm')
        so_luong = data.get('so_luong', self.instance.so_luong if self.instance else 0.0)
        _validate_inventory_quantity(don_vi, so_luong)
        return data

class MaterialIssueSerializer(serializers.ModelSerializer):
    nguoi_xuat = AppUserBasicSerializer(read_only=True)
    
    class Meta:
        model = MaterialIssue
        fields = [
            'id', 'receipt', 'ngay_xuat', 'ma_hang', 'mau', 'ten_vat_tu',
            'so_luong_kien', 'so_luong', 'don_vi', 'nguoi_nhan', 'nguoi_xuat',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at', 'nguoi_xuat']

    def validate(self, data):
        # Fallback to instance values on PATCH and validate positive finite quantity + integer when don_vi == 'chiếc'
        don_vi = data.get('don_vi', self.instance.don_vi if self.instance else 'm')
        so_luong = data.get('so_luong', self.instance.so_luong if self.instance else 0.0)
        _validate_inventory_quantity(don_vi, so_luong)
        return data
