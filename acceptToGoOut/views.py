import json
from datetime import datetime
from django.shortcuts import render
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.conf import settings

def index(request):
    name = request.GET.get('name', 'Linh')
    sender = request.GET.get('from', 'Bạn Xuân Hiếu')
    custom_q = request.GET.get('q', '')
    
    if custom_q:
        question = custom_q
    else:
        question = f"{name} ơi đi chơi với {sender} nhóoo ?"

    context = {
        'name': name,
        'sender': sender,
        'question': question,
    }
    return render(request, 'acceptToGoOut/index.html', context)

def plan_view(request):
    name = request.GET.get('name', 'Linh')
    sender = request.GET.get('from', 'Bạn Xuân Hiếu')
    context = {
        'name': name,
        'sender': sender,
        'initial_step': 'plan',
    }
    return render(request, 'acceptToGoOut/index.html', context)

@csrf_exempt
def save_plan(request):
    if request.method == 'POST':
        try:
            data = json.loads(request.body.decode('utf-8'))
            recipient = data.get('recipient', 'Linh')
            sender = data.get('sender', 'Bạn Xuân Hiếu')
            no_clicks = data.get('no_clicks', 0)
            date = data.get('date', 'Chưa chọn')
            time = data.get('time', 'Chưa chọn')
            activity = data.get('activity', 'Chưa chọn')
            note = data.get('note', '')

            now_str = datetime.now().strftime('%d/%m/%Y %H:%M:%S')
            
            log_entry = (
                f"==================================================\n"
                f"THỜI GIAN CHỐT KÈO: {now_str}\n"
                f"- Người được mời: {recipient}\n"
                f"- Người mời: {sender}\n"
                f"- Số lần ấn nút ko: {no_clicks} lần\n"
                f"- Ngày đi: {date}\n"
                f"- Thời gian: {time}\n"
                f"- Hoạt động: {activity}\n"
                f"- Lời nhắn: {note if note else '(Để trống)'}\n"
                f"==================================================\n\n"
            )

            file_path = settings.BASE_DIR / 'acceptToGoOut' / 'keo_di_choi.txt'
            file_path.parent.mkdir(parents=True, exist_ok=True)
            with open(file_path, 'a', encoding='utf-8') as f:
                f.write(log_entry)

            return JsonResponse({'status': 'success', 'message': 'Đã lưu thông tin vào keo_di_choi.txt!'})
        except Exception as e:
            return JsonResponse({'status': 'error', 'message': str(e)}, status=400)
            
    return JsonResponse({'status': 'error', 'message': 'Method not allowed'}, status=405)
