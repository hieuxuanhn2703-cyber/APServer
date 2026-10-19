from django.urls import path
from . import views

app_name = 'acceptToGoOut'

urlpatterns = [
    path('', views.index, name='index'),
    path('plan/', views.plan_view, name='plan'),
    path('save-plan/', views.save_plan, name='save_plan'),
]
