(() => {
  "use strict";

  const { audio, bitexcoFireworks, app } = window.Recap;
  const { $, state, showScreen, actions, resetAll, registerScene, registerReset } = app;

  registerScene(() => {
    // -----------------------------------------------------------------------
    // PHASE 4: SINH NHẬT ĐẦU TIÊN VÀO THÁNG 11 & QUÀ THẢO TỰ LÀM TẶNG TÙNG
    // -----------------------------------------------------------------------
    const BDAY_GIFTS = [
      {
        src: "./assets/gift-1-pudding.jpg",
        date: "30/08/2026",
        title: "Panna cotta em tự làm",
        sub: "Mấy hũ panna cotta này ăn siêu ngon luôn á!"
      },
      {
        src: "./assets/gift-2-pepero.jpg",
        date: "26/11/2026",
        title: "Bánh quy que tự trang trí",
        sub: "Nhìn xinh quá trời mà bữa đó không được ăn, tiếc ghê huhu."
      },
      {
        src: "./assets/gift-3-cookies.jpg",
        date: "26/11/2026",
        title: "Hộp bánh quy tự nướng",
        sub: "Bánh này ăn cũng ngon lắm nha, hơi thiếu độ giòn một xíu thôi chứ nói chung là ngonnnn, nhận được là anh vui lắm rồi!"
      }
    ];

    function selectBdayGift(idx) {
      const g = BDAY_GIFTS[idx] || BDAY_GIFTS[0];
      $("bdayGiftImg").src = g.src;
      $("bdayGiftDate").textContent = g.date;
      $("bdayGiftTitle").textContent = g.title;
      $("bdayGiftSub").textContent = g.sub;
      document.querySelectorAll(".bday-thumb").forEach((btn) => {
        btn.classList.toggle("active", Number(btn.dataset.gift) === idx);
      });
    }

    // Vũng Tàu 27/08 (Video kiểu Reels/Locket không thanh control thô + Ảnh đồ ăn)
    function syncVtauMuteIcon() {
      const vid = $("vtauVideo");
      $("vtauMuteIcon").innerHTML = vid.muted
        ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line>'
        : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>';
    }

    function setVtauTab(mode) {
      const isVid = mode === "video";
      const vid = $("vtauVideo");
      const img = $("vtauPhoto");
      vid.classList.toggle("hidden", !isVid);
      img.classList.toggle("hidden", isVid);
      $("btnVtauMute").classList.toggle("hidden", !isVid);
      document.querySelectorAll(".vtau-pill").forEach((b) => {
        b.classList.toggle("active", b.dataset.vtau === mode);
      });
      if (isVid) {
        vid.play().catch(() => {});
      } else {
        vid.pause();
      }
    }

    document.querySelectorAll(".vtau-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.unlock();
        audio.sfxPop();
        setVtauTab(btn.dataset.vtau);
      });
    });

    $("btnVtauMute").addEventListener("click", () => {
      const vid = $("vtauVideo");
      vid.muted = !vid.muted;
      if (vid.paused) vid.play().catch(() => {});
      syncVtauMuteIcon();
    });

    $("vtauVideo").addEventListener("click", () => {
      const vid = $("vtauVideo");
      if (vid.paused) vid.play().catch(() => {});
      else vid.pause();
    });

    $("btnShowBdayCard").addEventListener("click", () => {
      audio.unlock();
      audio.sfxFail();
      $("bdaySickAlert").classList.remove("hidden");
    });

    $("btnBdayReschedule").addEventListener("click", () => {
      audio.unlock();
      audio.sfxPop();
      $("bdaySickAlert").classList.add("hidden");
      $("btnShowBdayCard").classList.add("hidden");
      const card = $("bdayStoryCard");
      const sc = $("bdayScroll");
      card.classList.remove("hidden");
      sc.scrollTo({ top: Math.max(0, card.offsetTop - 12), behavior: "smooth" });
    });

    $("btnBdayBack").addEventListener("click", () => {
      audio.sfxPop();
      $("vtauVideo").pause();
      showScreen("screen3", 3);
      actions.showP3Sub?.("p3SubD");
    });

    $("btnShowBdayGifts").addEventListener("click", () => {
      audio.unlock();
      audio.sfxPop();
      $("btnShowBdayGifts").classList.add("hidden");
      const card = $("bdayGiftsCard");
      const sc = $("bdayScroll");
      card.classList.remove("hidden");
      sc.scrollTo({ top: Math.max(0, card.offsetTop - 12), behavior: "smooth" });
    });

    document.querySelectorAll(".bday-thumb").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.unlock();
        audio.sfxPop();
        selectBdayGift(Number(btn.dataset.gift));
      });
    });

    $("btnToPhase5").addEventListener("click", () => {
      audio.sfxPop();
      $("vtauVideo").pause();
      showScreen("screen6", 6);
    });

    // -----------------------------------------------------------------------
    // PHASE 6: HIỆN TẠI -> MÀN HIỆN CHỮ -> XEM PHÁO HOA BITEXCO DOT-MATRIX
    // -----------------------------------------------------------------------
    const screen6 = $("screen6");
    let f6Mode = "present"; // present | letter | fireworks
    let f6Timers = [];

    function clearF6Timers() {
      f6Timers.forEach((t) => clearTimeout(t));
      f6Timers = [];
      bitexcoFireworks?.stop();
    }

    function setF6Mode(mode) {
      clearF6Timers();
      f6Mode = mode;
      screen6.classList.toggle("fireworks-mode", mode === "fireworks");
      $("f6StepPresent").classList.toggle("hidden", mode !== "present");
      $("f6StepLetter").classList.toggle("hidden", mode !== "letter");
      $("f6StepFireworks").classList.toggle("hidden", mode !== "fireworks");

      if (mode === "letter") {
        ["f6Line1", "f6Line2", "f6Line3", "btnF6StartFireworks"].forEach((id) => {
          $(id).classList.remove("show");
        });
        f6Timers.push(setTimeout(() => $("f6Line1").classList.add("show"), 180));
        f6Timers.push(setTimeout(() => $("f6Line2").classList.add("show"), 1350));
        f6Timers.push(setTimeout(() => $("f6Line3").classList.add("show"), 2550));
        f6Timers.push(setTimeout(() => $("btnF6StartFireworks").classList.add("show"), 3350));
      }

      if (mode === "fireworks") {
        $("wishSheet").classList.add("hidden");
        bitexcoFireworks?.start();
      }
    }

    actions.enterFinale = () => {
      if (f6Mode !== "present") setF6Mode("present");
    };
    actions.leaveFinale = () => {
      clearF6Timers();
    };

    const openLetterStep = () => {
      if (f6Mode !== "present") return;
      audio.unlock();
      audio.sfxPop();
      setF6Mode("letter");
    };
    $("f6StepPresent").addEventListener("click", openLetterStep);
    $("f6StepPresent").addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openLetterStep();
      }
    });

    $("btnF6StartFireworks").addEventListener("click", () => {
      audio.unlock();
      setF6Mode("fireworks");
    });

    // Kéo ngang để ngắm toàn cảnh Sài Gòn (Cầu Ba Son <-> Bitexco <-> Landmark 81), chạm nhanh để bắn pháo hoa
    (() => {
      const stg = $("bitexcoStage");
      let down = false;
      let dragged = false;
      let startX = 0;
      let prevX = 0;
      let prevTime = 0;
      let velX = 0;

      stg.addEventListener("pointerdown", (e) => {
        if (f6Mode !== "fireworks") return;
        audio.unlock();
        down = true;
        dragged = false;
        startX = prevX = e.clientX;
        prevTime = performance.now();
        velX = 0;
        bitexcoFireworks?.setVelocity(0, stg.clientWidth || 390);
        stg.classList.add("dragging");
        try { stg.setPointerCapture(e.pointerId); } catch {}
      });

      stg.addEventListener("pointermove", (e) => {
        if (!down || f6Mode !== "fireworks") return;
        const dx = e.clientX - prevX;
        if (Math.abs(e.clientX - startX) > 6) dragged = true;
        const now = performance.now();
        const dt = Math.max(0.004, (now - prevTime) / 1000);
        velX = velX * 0.4 + (dx / dt) * 0.6;
        prevX = e.clientX;
        prevTime = now;
        bitexcoFireworks?.panBy(dx, stg.clientWidth || 390);
      });

      const endPan = (e) => {
        if (!down) return;
        down = false;
        stg.classList.remove("dragging");
        if (dragged) {
          bitexcoFireworks?.setVelocity(velX, stg.clientWidth || 390);
        } else if (e && e.type === "pointerup") {
          bitexcoFireworks?.launchAt(e.clientX, e.clientY);
        }
      };

      stg.addEventListener("pointerup", endPan);
      stg.addEventListener("pointercancel", endPan);
    })();

    $("btnOpenWish").addEventListener("click", () => {
      audio.unlock();
      audio.sfxPop();
      $("wishSheet").classList.remove("hidden");
    });

    $("btnCloseWish").addEventListener("click", () => {
      audio.sfxPop();
      $("wishSheet").classList.add("hidden");
    });
    $("wishSheet").addEventListener("click", (e) => {
      if (e.target === $("wishSheet")) {
        audio.sfxPop();
        $("wishSheet").classList.add("hidden");
      }
    });

    $("btnReplay").addEventListener("click", () => {
      audio.sfxPop();
      resetAll();
    });

    registerReset(() => {
      setVtauTab("video");
      const vtauVid = $("vtauVideo");
      vtauVid.pause();
      vtauVid.muted = true;
      syncVtauMuteIcon();
      $("bdaySickAlert").classList.add("hidden");
      $("btnShowBdayCard").classList.remove("hidden");
      $("bdayStoryCard").classList.add("hidden");
      $("btnShowBdayGifts").classList.remove("hidden");
      $("bdayGiftsCard").classList.add("hidden");
      selectBdayGift(0);

      clearF6Timers();
      $("wishSheet").classList.add("hidden");
      setF6Mode("present");
    });
  });
})();
