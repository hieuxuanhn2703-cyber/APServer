import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'ProcessMonitoring.settings')
django.setup()

from Working.models import AppUser
import hashlib

def make_pw(pw):
    return hashlib.md5(pw.encode('utf-8')).hexdigest()

worker_a, _ = AppUser.objects.get_or_create(account='worker_a')
worker_a.password = make_pw('123')
worker_a.is_approved = True
worker_a.role = 'NHA_CAT'
worker_a.name = 'Worker A'
worker_a.save()

worker_kcs, _ = AppUser.objects.get_or_create(account='worker_kcs')
worker_kcs.password = make_pw('123')
worker_kcs.is_approved = True
worker_kcs.role = 'KCS'
worker_kcs.name = 'Worker KCS'
worker_kcs.save()

print('Users worker_a and worker_kcs created/activated.')
