document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const questionCard = document.getElementById('questionCard');
  const planningCard = document.getElementById('planningCard');
  const questionTitle = document.getElementById('questionTitle');
  const mascotImg = document.getElementById('mascotImg');
  const mascotWrapper = document.getElementById('mascotWrapper');
  const btnYes = document.getElementById('btnYes');
  const btnNo = document.getElementById('btnNo');
  const actionsArea = document.getElementById('actionsArea');
  const clickHint = document.getElementById('clickHint');

  // Sound toggle
  const soundToggleBtn = document.getElementById('soundToggleBtn');
  let soundEnabled = true;

  // Modals & Ticket
  const ticketModal = document.getElementById('ticketModal');
  const btnCloseTicket = document.getElementById('btnCloseTicket');
  const btnCopyTicket = document.getElementById('btnCopyTicket');
  const btnRestart = document.getElementById('btnRestart');
  const toastMsg = document.getElementById('toastMsg');

  // Form Elements
  const dateInput = document.getElementById('dateInput');
  const timeInput = document.getElementById('timeInput');
  const customPlaceInput = document.getElementById('customPlaceInput');
  const noteInput = document.getElementById('noteInput');
  const btnSubmitPlan = document.getElementById('btnSubmitPlan');

  // Mascot Images
  const MASCOT_SHY = mascotImg.dataset.shy;
  const MASCOT_SAD = mascotImg.dataset.sad;
  const MASCOT_HAPPY = mascotImg.dataset.happy;

  // Sentences to display on each 'Kó' press
  const noMessages = [
    "Nghĩ lại đi mà...",
    "Mình sẽ buồn lắm đó...",
    "Đi đi vui lắm mà...",
    "Đi đi nhớ..."
  ];

  let noClickCount = 0;
  let isStacked = false;

  // Web Audio Synthesizer for cute sound effects
  let audioCtx = null;
  function getAudioContext() {
    if (!audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        audioCtx = new AudioContext();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function playPopSound() {
    if (!soundEnabled) return;
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(180, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.13);
    } catch (e) {
      // Audio not supported or blocked
    }
  }

  function playChimeSound() {
    if (!soundEnabled) return;
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.08);
        gain.gain.setValueAtTime(0.2, ctx.currentTime + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.08 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.08);
        osc.stop(ctx.currentTime + idx * 0.08 + 0.36);
      });
    } catch (e) {}
  }

  function playVictorySound() {
    if (!soundEnabled) return;
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const notes = [440, 554.37, 659.25, 880, 1108.73];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.1);
        gain.gain.setValueAtTime(0.25, ctx.currentTime + idx * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.1 + 0.4);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.1);
        osc.stop(ctx.currentTime + idx * 0.1 + 0.45);
      });
    } catch (e) {}
  }

  if (soundToggleBtn) {
    soundToggleBtn.addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      soundToggleBtn.textContent = soundEnabled ? '🔊' : '🔇';
      showToast(soundEnabled ? 'Đã bật âm thanh 🎵' : 'Đã tắt âm thanh 🔕');
    });
  }

  // ================= PASSWORD GATE LOGIC =================
  const passwordCard = document.getElementById('passwordCard');
  const passwordInput = document.getElementById('passwordInput');
  const btnSubmitPassword = document.getElementById('btnSubmitPassword');
  const btnTogglePassword = document.getElementById('btnTogglePassword');
  const passwordErrorHint = document.getElementById('passwordErrorHint');
  const passwordMascotImg = document.getElementById('passwordMascotImg');

  const CORRECT_PASS = 'yeucompilot';

  function unlockGate() {
    if (!passwordCard) return;
    playVictorySound();
    triggerMiniConfetti();

    passwordCard.style.opacity = '0';
    passwordCard.style.transform = 'scale(0.95)';
    passwordCard.style.transition = 'all 0.35s ease';

    setTimeout(() => {
      passwordCard.style.display = 'none';
      if (questionCard) {
        questionCard.style.display = 'block';
        questionCard.style.opacity = '0';
        questionCard.style.transform = 'scale(0.95)';
        questionCard.style.transition = 'all 0.35s ease';
        requestAnimationFrame(() => {
          questionCard.style.opacity = '1';
          questionCard.style.transform = 'scale(1)';
        });
      }
    }, 350);
  }

  function handleCheckPassword() {
    if (!passwordInput) return;
    const entered = passwordInput.value.trim().toLowerCase();

    if (entered === CORRECT_PASS) {
      if (passwordErrorHint) {
        passwordErrorHint.classList.remove('show');
        passwordErrorHint.textContent = '';
      }
      unlockGate();
    } else {
      playPopSound();
      passwordInput.classList.add('input-error');
      if (passwordMascotImg && MASCOT_SAD) {
        passwordMascotImg.src = MASCOT_SAD;
      }
      if (passwordErrorHint) {
        passwordErrorHint.textContent = 'Sai òi 🥺 Thử lại nhó!';
        passwordErrorHint.classList.add('show');
      }
      setTimeout(() => {
        passwordInput.classList.remove('input-error');
      }, 700);
      passwordInput.focus();
    }
  }

  if (passwordInput) {
    setTimeout(() => {
      passwordInput.focus();
    }, 200);

    // Auto check if typed or pasted
    passwordInput.addEventListener('input', () => {
      if (passwordInput.value.trim().toLowerCase() === CORRECT_PASS) {
        handleCheckPassword();
      }
    });

    passwordInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleCheckPassword();
      }
    });
  }

  if (btnSubmitPassword) {
    btnSubmitPassword.addEventListener('click', handleCheckPassword);
  }

  if (btnTogglePassword && passwordInput) {
    btnTogglePassword.addEventListener('click', () => {
      if (passwordInput.type === 'password') {
        passwordInput.type = 'text';
        btnTogglePassword.textContent = '🙈';
      } else {
        passwordInput.type = 'password';
        btnTogglePassword.textContent = '👁️';
      }
    });
  }

  // Handle Kó click
  btnNo.addEventListener('click', (e) => {
    // If already stacked on top of "Có", clicking "Kó" acts as "Có" and proceeds!
    if (isStacked || noClickCount >= 4) {
      goToPlanPage();
      return;
    }

    noClickCount++;
    playPopSound();

    // Trigger mascot reaction
    mascotImg.src = MASCOT_SAD;
    mascotWrapper.classList.remove('bounce');
    void mascotWrapper.offsetWidth;
    mascotWrapper.classList.add('shake');

    // Update message text
    const msgIndex = Math.min(noClickCount - 1, noMessages.length - 1);
    questionTitle.textContent = noMessages[msgIndex];
    questionTitle.classList.remove('text-pop');
    void questionTitle.offsetWidth;
    questionTitle.classList.add('text-pop');

    // Scale up "Có" button moderately so it fits well on phone screens
    const yesScale = 1 + (noClickCount * 0.08);
    btnYes.style.transform = `scale(${yesScale})`;

    // Move btnNo to body so fixed position is 100% relative to viewport,
    // avoiding backdrop-filter containing block issues on mobile browsers
    if (btnNo.parentElement !== document.body) {
      document.body.appendChild(btnNo);
    }

    if (noClickCount < 4) {
      // Moves around the whole screen randomly
      dodgeButton(btnNo);
      clickHint.textContent = `Bạn đã từ chối ${noClickCount} lần rồi đấy 🥺`;
    } else {
      // On 4th click: "sau 4 lần ấn nút ko thì nút ko sẽ di chuyển đè lên nút có"
      isStacked = true;
      stackNoOverYes();
      clickHint.innerHTML = "Đi đi mà nhớ 🥺";
    }
  });

  // Handle Có click
  btnYes.addEventListener('click', () => {
    goToPlanPage();
  });

  // Dodges the "Kó" button randomly across the whole visible screen (viewport bounds)
  function dodgeButton(btn) {
    btn.style.position = 'fixed';
    btn.style.zIndex = '990';
    btn.style.transition = 'left 0.3s cubic-bezier(0.34, 1.56, 0.64, 1), top 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)';

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const btnW = btn.offsetWidth || 70;
    const btnH = btn.offsetHeight || 38;

    // Keep padding from screen edges so it never overflows
    const pad = 16;
    const minLeft = pad;
    const maxLeft = Math.max(minLeft + 20, vw - btnW - pad);
    const minTop = pad;
    const maxTop = Math.max(minTop + 20, vh - btnH - pad);

    const yesRect = btnYes.getBoundingClientRect();
    let randomLeft, randomTop;
    let attempts = 0;

    do {
      randomLeft = Math.floor(Math.random() * (maxLeft - minLeft + 1)) + minLeft;
      randomTop = Math.floor(Math.random() * (maxTop - minTop + 1)) + minTop;
      attempts++;

      // Don't land right on top of btnYes during clicks 1, 2, 3
      const overlapsYes = (
        randomLeft < yesRect.right + 20 &&
        randomLeft + btnW > yesRect.left - 20 &&
        randomTop < yesRect.bottom + 20 &&
        randomTop + btnH > yesRect.top - 20
      );

      // Jump noticeably away from current position
      const currentLeft = parseFloat(btn.style.left) || 0;
      const currentTop = parseFloat(btn.style.top) || 0;
      const movedFar = Math.hypot(randomLeft - currentLeft, randomTop - currentTop) > 80;

      if ((!overlapsYes && movedFar) || attempts > 15) {
        break;
      }
    } while (attempts < 20);

    btn.style.left = `${randomLeft}px`;
    btn.style.top = `${randomTop}px`;
  }

  // Snaps "Kó" directly on top of "Có": bé lại và nằm ở trên chốc nút Có
  function stackNoOverYes() {
    btnNo.textContent = 'Kó';
    btnNo.classList.add('stacked-over-yes');

    // Nút Kó bé lại nhỏ gọn, có viền trắng nổi bật
    btnNo.style.position = 'fixed';
    btnNo.style.transition = 'all 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)';
    btnNo.style.padding = '4px 14px';
    btnNo.style.fontSize = '12px';
    btnNo.style.fontWeight = '800';
    btnNo.style.width = 'auto';
    btnNo.style.height = 'auto';
    btnNo.style.borderRadius = '16px';
    btnNo.style.border = '2px solid #ffffff';
    btnNo.style.boxShadow = '0 3px 10px rgba(0, 0, 0, 0.35)';
    btnNo.style.zIndex = '999';

    function placeInsideYes() {
      const yesRect = btnYes.getBoundingClientRect();
      const noW = btnNo.offsetWidth || 48;
      const noH = btnNo.offsetHeight || 26;

      // Căn chính xác giữa mặt nút Có (nhảy vào trong chữ Có)
      const targetLeft = yesRect.left + (yesRect.width - noW) / 2;
      const targetTop = yesRect.top + (yesRect.height - noH) / 2;

      btnNo.style.left = `${targetLeft}px`;
      btnNo.style.top = `${targetTop}px`;
    }

    placeInsideYes();
    requestAnimationFrame(placeInsideYes);
    setTimeout(placeInsideYes, 320);
  }

  // Transition to planning page
  function goToPlanPage() {
    playChimeSound();
    triggerMiniConfetti();

    // Ẩn và gỡ nút Kó để không bị nổi trên màn hình khi sang trang chọn lịch
    btnNo.style.display = 'none';
    if (btnNo.parentElement) {
      btnNo.remove();
    }

    // Fade out question card smoothly
    questionCard.style.opacity = '0';
    questionCard.style.transform = 'scale(0.95)';
    questionCard.style.transition = 'all 0.35s ease';

    setTimeout(() => {
      questionCard.style.display = 'none';
      planningCard.style.display = 'block';

      // Set default date to tomorrow
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      dateInput.value = tomorrow.toISOString().split('T')[0];
      timeInput.value = '19:00';

      // Scroll smoothly to top
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 350);
  }

  // Form Chips & Selectors
  // Date chips
  document.querySelectorAll('.date-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.date-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      const val = chip.dataset.value;
      const today = new Date();

      if (val === 'today') {
        dateInput.value = today.toISOString().split('T')[0];
      } else if (val === 'tomorrow') {
        const d = new Date();
        d.setDate(d.getDate() + 1);
        dateInput.value = d.toISOString().split('T')[0];
      } else if (val === 'saturday') {
        const d = new Date();
        const day = d.getDay();
        const diff = (6 - day + 7) % 7 || 7;
        d.setDate(d.getDate() + diff);
        dateInput.value = d.toISOString().split('T')[0];
      } else if (val === 'sunday') {
        const d = new Date();
        const day = d.getDay();
        const diff = (7 - day) % 7 || 7;
        d.setDate(d.getDate() + diff);
        dateInput.value = d.toISOString().split('T')[0];
      }
    });
  });

  // Time chips
  document.querySelectorAll('.time-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.time-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      timeInput.value = chip.dataset.value;
    });
  });

  // Activity cards (multi-select)
  const selectedActivities = new Set();
  document.querySelectorAll('.activity-card').forEach(card => {
    if (card.classList.contains('active')) {
      selectedActivities.add(card.dataset.activity);
    }
    card.addEventListener('click', () => {
      card.classList.toggle('active');
      const act = card.dataset.activity;
      if (card.classList.contains('active')) {
        selectedActivities.add(act);
      } else {
        selectedActivities.delete(act);
      }
    });
  });

  // Submit plan
  btnSubmitPlan.addEventListener('click', () => {
    // Hoạt động bao gồm các thẻ được chọn + kế hoạch khác (nếu có)
    const activitiesArray = Array.from(selectedActivities);
    const customPlan = customPlaceInput ? customPlaceInput.value.trim() : '';

    // Bắt buộc phải chọn "Đi đâu thì hợp lý nhờ ?" hoặc ghi vào "Kế hoạch khác"
    if (activitiesArray.length === 0 && !customPlan) {
      showToast('Hãy chọn ít nhất 1 hoạt động hoặc ghi kế hoạch khác nha! 😉');

      const actGrid = document.querySelector('.activity-grid');
      const customInput = document.getElementById('customPlaceInput');
      if (actGrid) {
        actGrid.classList.remove('shake-section');
        void actGrid.offsetWidth;
        actGrid.classList.add('shake-section');
      }
      if (customInput) {
        customInput.focus();
      }
      return;
    }

    playVictorySound();
    triggerFullConfetti();

    // Populate ticket info
    const recipient = document.getElementById('ticketRecipient');
    const sender = document.getElementById('ticketSender');
    const noClicksVal = document.getElementById('ticketNoClicks');
    const dateVal = document.getElementById('ticketDate');
    const timeVal = document.getElementById('ticketTime');
    const activityVal = document.getElementById('ticketActivity');
    const noteVal = document.getElementById('ticketNote');

    if (noClicksVal) noClicksVal.textContent = `${noClickCount} lần`;

    const rawDate = dateInput ? dateInput.value : '';
    let formattedDate = rawDate;
    if (rawDate) {
      const parts = rawDate.split('-');
      if (parts.length === 3) {
        formattedDate = `${parts[2]}/${parts[1]}/${parts[0]}`;
      }
    }

    if (customPlan) {
      activitiesArray.push(customPlan);
    }
    const activitiesList = activitiesArray.join(', ');

    // Lời nhắn: nếu không ghi gì thì để trống
    const noteText = noteInput ? noteInput.value.trim() : '';

    if (dateVal) dateVal.textContent = formattedDate || '';
    if (timeVal) timeVal.textContent = timeInput ? timeInput.value : '';
    if (activityVal) activityVal.textContent = activitiesList;
    if (noteVal) noteVal.textContent = noteText; // Để trống nếu không ghi gì

    // Gửi thông tin lên server để lưu vào file keo_di_choi.txt
    const recipientText = recipient ? recipient.textContent.trim() : 'Linh';
    const senderText = sender ? sender.textContent.trim() : 'Bạn Xuân Hiếu';
    const timeText = timeInput ? timeInput.value : '';
    const saveUrl = window.SAVE_PLAN_URL || '/only_for_linh/save-plan/';

    fetch(saveUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        recipient: recipientText,
        sender: senderText,
        no_clicks: noClickCount,
        date: formattedDate || 'Chưa chọn',
        time: timeText || 'Chưa chọn',
        activity: activitiesList || 'Chưa chọn',
        note: noteText || ''
      })
    }).then(async res => {
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error((data && data.message) || `Lỗi máy chủ (${res.status})`);
      }
      return data;
    }).then(data => {
      console.log('Đã lưu chốt kèo:', data);
    }).catch(err => {
      console.error('Lỗi khi lưu chốt kèo:', err);
    });

    // Show ticket modal
    ticketModal.style.display = 'flex';
  });

  // Close ticket modal
  if (btnCloseTicket) {
    btnCloseTicket.addEventListener('click', () => {
      ticketModal.style.display = 'none';
    });
  }

  // Copy Ticket message for Zalo / Messenger
  if (btnCopyTicket) {
    btnCopyTicket.addEventListener('click', () => {
      const recipientName = document.getElementById('ticketRecipient')?.textContent || '';
      const senderName = document.getElementById('ticketSender')?.textContent || '';
      const noClicksText = document.getElementById('ticketNoClicks')?.textContent || '';
      const dateText = document.getElementById('ticketDate')?.textContent || '';
      const timeText = document.getElementById('ticketTime')?.textContent || '';
      const actText = document.getElementById('ticketActivity')?.textContent || '';
      const noteText = document.getElementById('ticketNote')?.textContent || '';

      let shareText = `🎟️ KÈO ĐI CHƠI ĐÃ ĐƯỢC CHỐT! 🎟️\n` +
        `💖 Người được rủ: ${recipientName}\n` +
        `💌 Người rủ: ${senderName}\n`;

      if (noClicksText) {
        shareText += `🙈 Số lần ấn nút ko: ${noClicksText}\n`;
      }

      if (dateText) {
        shareText += `📅 Ngày: ${dateText}\n`;
      }
      if (timeText) {
        shareText += `⏰ Thời gian: ${timeText}\n`;
      }
      if (actText) {
        shareText += `🎯 Hoạt động: ${actText}\n`;
      }
      if (noteText) {
        shareText += `📝 Lời nhắn: ${noteText}\n`;
      }
      shareText += `🔒 Không được bùng đâu đấy!`;

      navigator.clipboard.writeText(shareText).then(() => {
        showToast('Đã sao chép! Hãy dán gửi qua Messenger/Zalo nha 💌');
      }).catch(() => {
        showToast('Sao chép thất bại, hãy chụp màn hình lại nhé!');
      });
    });
  }

  // Restart
  if (btnRestart) {
    btnRestart.addEventListener('click', () => {
      window.location.reload();
    });
  }

  // Toast Helper
  function showToast(msg) {
    toastMsg.textContent = msg;
    toastMsg.classList.add('show');
    setTimeout(() => {
      toastMsg.classList.remove('show');
    }, 2800);
  }

  // Canvas Confetti
  const canvas = document.getElementById('confettiCanvas');
  const ctx = canvas ? canvas.getContext('2d') : null;
  let particles = [];
  let confettiAnimId = null;

  function resizeCanvas() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', () => {
    resizeCanvas();
    if (isStacked) {
      stackNoOverYes();
    }
  });
  window.addEventListener('scroll', () => {
    if (isStacked) {
      stackNoOverYes();
    }
  });
  resizeCanvas();

  function triggerMiniConfetti() {
    createParticles(40);
  }

  function triggerFullConfetti() {
    createParticles(120);
  }

  function createParticles(count) {
    if (!ctx) return;
    const colors = ['#22c55e', '#16a34a', '#4ade80', '#86efac', '#facc15', '#38bdf8', '#a7f3d0'];
    for (let i = 0; i < count; i++) {
      particles.push({
        x: window.innerWidth / 2 + (Math.random() * 200 - 100),
        y: window.innerHeight / 2,
        r: Math.random() * 6 + 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        vx: (Math.random() - 0.5) * 16,
        vy: (Math.random() - 0.9) * 18,
        gravity: 0.35,
        opacity: 1,
        rotation: Math.random() * 360,
        rotSpeed: (Math.random() - 0.5) * 10
      });
    }

    if (!confettiAnimId) {
      animateConfetti();
    }
  }

  function animateConfetti() {
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.vx *= 0.98;
      p.opacity -= 0.008;
      p.rotation += p.rotSpeed;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rotation * Math.PI) / 180);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, p.opacity);
      ctx.fillRect(-p.r, -p.r, p.r * 2, p.r * 1.4);
      ctx.restore();

      if (p.opacity <= 0 || p.y > window.innerHeight + 50) {
        particles.splice(i, 1);
      }
    }

    if (particles.length > 0) {
      confettiAnimId = requestAnimationFrame(animateConfetti);
    } else {
      confettiAnimId = null;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  // Floating background hearts generator
  const bgContainer = document.querySelector('.floating-hearts-bg');
  if (bgContainer) {
    const heartIcons = ['🍀', '🌿', '🌱', '✨', '💚', '🍃', '⭐', '🎈'];
    for (let i = 0; i < 18; i++) {
      const heart = document.createElement('div');
      heart.className = 'bg-heart';
      heart.textContent = heartIcons[Math.floor(Math.random() * heartIcons.length)];
      heart.style.left = `${Math.random() * 95}%`;
      heart.style.animationDelay = `${Math.random() * 10}s`;
      heart.style.animationDuration = `${8 + Math.random() * 8}s`;
      heart.style.fontSize = `${16 + Math.random() * 14}px`;
      bgContainer.appendChild(heart);
    }
  }

  // Custom link modal
  const createLinkBtn = document.getElementById('createLinkBtn');
  const linkModal = document.getElementById('linkModal');
  const btnCloseLinkModal = document.getElementById('btnCloseLinkModal');
  const btnGenerateCustomLink = document.getElementById('btnGenerateCustomLink');
  const customRecipientInput = document.getElementById('customRecipient');
  const customSenderInput = document.getElementById('customSender');
  const generatedLinkContainer = document.getElementById('generatedLinkContainer');
  const generatedLinkInput = document.getElementById('generatedLinkInput');
  const btnCopyGeneratedLink = document.getElementById('btnCopyGeneratedLink');

  if (createLinkBtn) {
    createLinkBtn.addEventListener('click', () => {
      linkModal.style.display = 'flex';
    });
  }
  if (btnCloseLinkModal) {
    btnCloseLinkModal.addEventListener('click', () => {
      linkModal.style.display = 'none';
    });
  }
  if (btnGenerateCustomLink) {
    btnGenerateCustomLink.addEventListener('click', () => {
      const rName = customRecipientInput.value.trim() || 'Linh';
      const sName = customSenderInput.value.trim() || 'Anh';
      const url = `${window.location.origin}${window.location.pathname}?name=${encodeURIComponent(rName)}&from=${encodeURIComponent(sName)}`;
      generatedLinkInput.value = url;
      generatedLinkContainer.style.display = 'block';
    });
  }
  if (btnCopyGeneratedLink) {
    btnCopyGeneratedLink.addEventListener('click', () => {
      navigator.clipboard.writeText(generatedLinkInput.value).then(() => {
        showToast('Đã copy link! Gửi cho bạn ấy ngay nhé 🎉');
      });
    });
  }
});
