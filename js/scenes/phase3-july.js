(() => {
  "use strict";

  const { audio, showToast, spawnHearts, app } = window.Recap;
  const { $, state, showScreen, actions, registerScene, registerReset } = app;

  registerScene(() => {
    let filmTanaSeen = false;
    let filmTableSeen = false;
    let pizzaPanDidDrag = false;
    let rideTimer = null;
    let ridingToPizza = false;

    function clearRideTimer() {
      clearTimeout(rideTimer);
      rideTimer = null;
      ridingToPizza = false;
    }

    function showP3Sub(subId, heading) {
      clearRideTimer();
      state.currentP3Sub = subId;
      const isJuly = subId === "p3SubA";
      const isFilm = subId === "p3SubB" || subId === "p3SubC" || subId === "p3SubD";
      const s3 = $("screen3");
      s3.classList.toggle("july-mode", isJuly);
      s3.classList.toggle("film-mode", isFilm);
      $("julyChrome").classList.toggle("hidden", !isJuly);
      $("julyHomeInd").classList.toggle("hidden", !isJuly);
      $("p3DarkHead").classList.toggle("hidden", isJuly || isFilm);
      if (isJuly) $("julyHeaderTitle").textContent = "Tháng 7";
      if (state.phase === 3) $("hudTop").classList.toggle("hidden-hud", isJuly || isFilm);

      ["p3SubA", "p3SubB", "p3SubC", "p3SubD"].forEach((id) => {
        $(id).classList.toggle("hidden", id !== subId);
      });
      if (heading) $("p3Heading").textContent = heading;

      if (subId === "p3SubB") {
        stopDamSenTimers();
        openFilmScene("pickup");
      } else if (subId === "p3SubC") {
        audio.setCafe(0);
        startDamSenScene();
      } else {
        stopDamSenTimers();
        audio.setCafe(0);
        audio.setRain(0);
      }
    }

    function updatePizzaCaption() {
      const done = (filmTanaSeen ? 1 : 0) + (filmTableSeen ? 1 : 0);
      const readyToLeave = done === 2;
      $("pizzaInteractCount").textContent = readyToLeave ? "Hoàn thành" : `${done} / 2`;
      $("questTable").classList.toggle("done", filmTableSeen);
      $("questTana").classList.toggle("done", filmTanaSeen);
      $("questMainList").classList.toggle("hidden", readyToLeave);
      $("questExitRow").classList.toggle("hidden", !readyToLeave);

      const door = $("svgDoorProp");
      door.classList.toggle("door-locked", !readyToLeave);
      door.classList.toggle("svg-interact", readyToLeave);
      $("doorSparkles").classList.toggle("hidden", !readyToLeave);
    }

    function getPizzaMaxPan() {
      const vp = $("pizzaPanViewport");
      const track = $("pizzaPanTrack");
      if (!vp || !track) return 288;
      return Math.max(1, track.offsetWidth - vp.clientWidth);
    }

    function setPizzaPan(pct, playSound = false, animate = true) {
      const clamped = Math.max(0, Math.min(1, Number(pct) || 0));
      if (playSound && Math.abs(clamped - (state.pizzaPanIdx || 0)) > 0.15) audio.sfxPop();
      state.pizzaPanIdx = clamped;
      const track = $("pizzaPanTrack");
      const vp = $("pizzaPanViewport");
      const maxPan = getPizzaMaxPan();
      if (!animate) vp.classList.add("dragging");
      track.style.transform = `translate3d(${(-clamped * maxPan).toFixed(1)}px, 0, 0)`;
      if (!animate) requestAnimationFrame(() => vp.classList.remove("dragging"));

      const thumb = $("panThumb");
      if (thumb) thumb.style.transform = `translate3d(${(clamped * 36).toFixed(1)}px, 0, 0)`;
      updatePizzaCaption();
    }

    function openFilmScene(which) {
      clearRideTimer();
      state.filmStep = which;
      const isPickup = which === "pickup";
      $("scene2dPickup").classList.toggle("hidden", !isPickup);
      $("scene2dPizza").classList.toggle("hidden", isPickup);
      $("pcxGroup").classList.remove("pcx-drive-out");
      if (!isPickup) setPizzaPan(0, false, false);
      // Cảnh đón xe: tiếng mưa 6h chiều; trong quán Pizza: tiếng xì xào nói chuyện ấm cúng + mưa rất khẽ ngoài cửa
      audio.setRain(isPickup ? 0.36 : 0.05);
      audio.setCafe(isPickup ? 0 : 0.85);
    }

    function updateFilmProgress() {
      $("svgTanaProp").classList.toggle("done", filmTanaSeen);
      $("svgTableProp").classList.toggle("done", filmTableSeen);
      updatePizzaCaption();
    }

    // Kéo ngang tự do liên tục trong cùng 1 cảnh (dừng ở đâu giữ nguyên góc nhìn ở đó)
    (() => {
      const vp = $("pizzaPanViewport");
      const track = $("pizzaPanTrack");
      let dragging = false;
      let captured = false;
      let startX = 0;
      let startPanPx = 0;
      let curPanPx = 0;

      vp.addEventListener("pointerdown", (e) => {
        if (e.target.closest("button")) return;
        audio.unlock();
        dragging = true;
        captured = false;
        pizzaPanDidDrag = false;
        startX = e.clientX;
        const maxPan = getPizzaMaxPan();
        startPanPx = (state.pizzaPanIdx || 0) * maxPan;
        curPanPx = startPanPx;
      });

      vp.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const dx = e.clientX - startX;
        if (!captured && Math.abs(dx) > 6) {
          captured = true;
          pizzaPanDidDrag = true;
          vp.classList.add("dragging");
          try { vp.setPointerCapture(e.pointerId); } catch {}
        }
        if (!captured) return;
        const maxPan = getPizzaMaxPan();
        let nextPx = startPanPx - dx;
        if (nextPx < 0) nextPx *= 0.22;
        if (nextPx > maxPan) nextPx = maxPan + (nextPx - maxPan) * 0.22;
        curPanPx = nextPx;
        track.style.transform = `translate3d(${(-nextPx).toFixed(1)}px, 0, 0)`;
        const clampedPct = Math.max(0, Math.min(1, nextPx / maxPan));
        const thumb = $("panThumb");
        if (thumb) thumb.style.transform = `translate3d(${(clampedPct * 36).toFixed(1)}px, 0, 0)`;
      });

      const endDrag = () => {
        if (!dragging) return;
        dragging = false;
        vp.classList.remove("dragging");
        if (captured) {
          captured = false;
          const maxPan = getPizzaMaxPan();
          const finalPct = Math.max(0, Math.min(1, curPanPx / maxPan));
          setPizzaPan(finalPct, false, curPanPx < 0 || curPanPx > maxPan);
        }
        if (pizzaPanDidDrag) setTimeout(() => { pizzaPanDidDrag = false; }, 60);
      };

      vp.addEventListener("pointerup", endDrag);
      vp.addEventListener("pointercancel", endDrag);
    })();

    $("btnRideToPizza").addEventListener("click", () => {
      if (ridingToPizza) return;
      ridingToPizza = true;
      audio.unlock();
      audio.sfxPop();
      $("pcxGroup").classList.add("pcx-drive-out");
      rideTimer = setTimeout(() => {
        rideTimer = null;
        ridingToPizza = false;
        if (state.screenId === "screen3" && state.currentP3Sub === "p3SubB") {
          openFilmScene("pizza");
        }
      }, 680);
    });

    const openTanaSheet = () => {
      if (pizzaPanDidDrag) return;
      audio.unlock();
      audio.sfxPop();
      $("sheetTana").classList.remove("hidden");
    };
    const closeTanaSheet = () => {
      audio.sfxPop();
      $("sheetTana").classList.add("hidden");
      filmTanaSeen = true;
      updateFilmProgress();
    };
    $("svgTanaProp").addEventListener("click", openTanaSheet);
    $("btnCloseTana").addEventListener("click", closeTanaSheet);

    let pizzaBites = 0; // 0..2 (2 = ăn đúng 1 nửa)
    let pastaBites = 0; // 0..2 (2 = ăn đúng 1 nửa)
    let kombuSips = 0;  // 0..2 (tùy thích, trừ nước)

    function syncFoodZoomUI() {
      $("zPizzaS1").classList.toggle("eaten", pizzaBites >= 1);
      $("zPizzaS2").classList.toggle("eaten", pizzaBites >= 2);
      $("zPizzaCrumbs").classList.toggle("hidden", pizzaBites === 0);
      $("zoomPizza").classList.toggle("done", pizzaBites >= 2);
      $("mainPizzaEatenHalf").classList.toggle("hidden", pizzaBites < 2);

      $("zPastaR1").classList.toggle("eaten", pastaBites >= 1);
      $("zPastaR2").classList.toggle("eaten", pastaBites >= 2);
      $("zPastaSmudge").classList.toggle("hidden", pastaBites === 0);
      $("zoomPasta").classList.toggle("done", pastaBites >= 2);
      $("mainPastaEatenHalf").classList.toggle("hidden", pastaBites < 2);

      const liqY = kombuSips === 0 ? 26 : kombuSips === 1 ? 68 : 118;
      const liqH = kombuSips === 0 ? 94 : kombuSips === 1 ? 52 : 0;
      $("zKombuLiquid").setAttribute("y", String(liqY));
      $("zKombuLiquid").setAttribute("height", String(liqH));
      $("zKombuFoam").setAttribute("y", String(liqY));
      $("zKombuFoam").style.opacity = kombuSips >= 2 ? "0" : "0.65";
      $("zKombuCap").style.transform = kombuSips > 0 ? "translate(10px, -8px) rotate(22deg)" : "";
      $("zKombuCap").style.opacity = kombuSips > 0 ? "0.85" : "1";
      $("mainKombuEmpty").classList.toggle("hidden", kombuSips < 2);

      const mealReady = pizzaBites >= 2 && pastaBites >= 2;
      if (mealReady) {
        $("foodZoomHint").innerHTML = "Ăn mỗi món <strong>1 nửa</strong> ngon lành rồi, bấm dấu X để quay lại bàn nha.";
      }
    }

    const openTableSheet = () => {
      if (pizzaPanDidDrag) return;
      audio.unlock();
      audio.sfxPop();
      syncFoodZoomUI();
      $("sheetTable").classList.remove("hidden");
    };
    const closeTableSheet = () => {
      audio.sfxPop();
      $("sheetTable").classList.add("hidden");
      if (pizzaBites >= 2 && pastaBites >= 2) {
        filmTableSeen = true;
        updateFilmProgress();
      }
    };
    $("svgTableProp").addEventListener("click", openTableSheet);
    $("btnCloseTable").addEventListener("click", closeTableSheet);

    $("zoomPizza").addEventListener("click", () => {
      audio.unlock();
      if (pizzaBites >= 2) {
        audio.sfxPop();
        $("foodZoomHint").textContent = "Ăn đúng 1 nửa cái pizza thôi, nửa kia chừa lại nha.";
        return;
      }
      pizzaBites++;
      audio.noiseBurst(0.11, 1400, 0.16);
      syncFoodZoomUI();
    });

    $("zoomPasta").addEventListener("click", () => {
      audio.unlock();
      if (pastaBites >= 2) {
        audio.sfxPop();
        $("foodZoomHint").textContent = "Mì cua cũng ăn 1 nửa thôi nha.";
        return;
      }
      pastaBites++;
      audio.sfxPop();
      syncFoodZoomUI();
    });

    $("zoomKombucha").addEventListener("click", () => {
      audio.unlock();
      if (kombuSips >= 2) {
        audio.sfxPop();
        return;
      }
      kombuSips++;
      audio.tone(540 + kombuSips * 90, 0.11, "sine", 0.14, 760);
      syncFoodZoomUI();
    });

    $("btnJulyBack").addEventListener("click", () => {
      audio.sfxPop();
      showScreen("screen2", 2);
    });

    $("btnJulyStep2").addEventListener("click", () => {
      audio.unlock();
      audio.sfxPop();
      $("btnJulyStep2").classList.add("hidden");
      const card2 = $("julyCard2");
      card2.classList.remove("hidden");
      card2.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });

    $("btnJulyStep3").addEventListener("click", () => {
      audio.unlock();
      audio.sfxPop();
      $("btnJulyStep3").classList.add("hidden");
      const card3 = $("failCard");
      card3.classList.remove("hidden");
      card3.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });

    $("btnSeeFail").addEventListener("click", () => {
      audio.unlock();
      audio.sfxFail();
      const failCard = $("failCard");
      failCard.classList.remove("shake");
      void failCard.offsetWidth;
      failCard.classList.add("shake");
      $("failResultBox").classList.remove("hidden");
      $("btnSeeFail").classList.add("hidden");
      $("btnToPizza").classList.remove("hidden");
      failCard.scrollIntoView({ behavior: "smooth", block: "end" });
    });

    $("btnToPizza").addEventListener("click", () => {
      audio.unlock();
      audio.sfxPop();
      actions.openIgPart3?.();
    });

    // 3C: PHIM 2D · ĐƯỜNG KÊNH TÂN HÓA - ĐẦM SEN (ĐANG ĐI CHƠI TẠNH RÁO -> ĐÙNG CÁI GIÔNG MƯA ÀO TỚI -> SUY NGHĨ CỦA TÙNG)
    let dsStep = 0; // 0 = đang đi chơi trời tạnh, 1 = giông mưa cái ào + suy nghĩ 1, 2 = suy nghĩ 2 ("má xui ta...")
    let dsStormTimer = null;

    const DS_THOUGHTS = [
      "Ủa trời ơi, nãy giờ đang đi chơi tạnh ráo ngon lành mà vừa tới khúc Đầm Sen cái tự nhiên nổi giông ầm ầm rồi đổ mưa cái ào vậy trời...",
      "Má xui ta... hết chuyện để thử thách rồi hay sao, chẳng lẽ hai đứa mình không hợp nhau nên mới bị vậy hả trời?!"
    ];

    function stopDamSenTimers() {
      clearTimeout(dsStormTimer);
      dsStormTimer = null;
    }

    function flashDamSenLightning() {
      const flash = $("dsFlash");
      const bolt = $("dsBolt");
      flash.classList.remove("flash-now");
      bolt.classList.remove("flash-now");
      void flash.offsetWidth;
      flash.classList.add("flash-now");
      bolt.classList.add("flash-now");
      audio.sfxThunder();
    }

    function showDamSenThought(idx) {
      const wrap = $("dsThoughtWrap");
      wrap.classList.remove("hidden");
      wrap.style.animation = "none";
      void wrap.offsetWidth;
      wrap.style.animation = "";
      $("dsThoughtText").textContent = DS_THOUGHTS[idx];
    }

    function triggerDamSenStorm() {
      stopDamSenTimers();
      dsStep = 1;
      $("dsStage").classList.add("storming");
      $("dsMouthHappy").classList.add("hidden");
      $("dsMouthWorry").classList.remove("hidden");
      $("dsSweat").classList.remove("hidden");
      $("dsCaptionText").textContent =
        "Ai ngờ vừa chạy tới khúc Đầm Sen thì trời bỗng tối sầm, nổi giông ầm ầm rồi mưa trút xuống cái ào không kịp trở tay...";
      flashDamSenLightning();
      audio.setRain(0.95);
      showDamSenThought(0);
      const nextBtn = $("btnDamSenNext");
      nextBtn.textContent = "Đọc tiếp suy nghĩ của anh";
      nextBtn.classList.remove("hidden");
    }

    function startDamSenScene() {
      stopDamSenTimers();
      dsStep = 0;
      $("dsStage").classList.remove("storming");
      $("dsMouthHappy").classList.remove("hidden");
      $("dsMouthWorry").classList.add("hidden");
      $("dsSweat").classList.add("hidden");
      $("dsThoughtWrap").classList.add("hidden");
      $("dsFlash").classList.remove("flash-now");
      $("dsBolt").classList.remove("flash-now");
      $("btnDamSenNext").classList.add("hidden");
      $("dsCaptionText").textContent =
        "Rời quán Pizza hai đứa đi chơi, trời lúc đó tạnh ráo mát mẻ lắm, cứ thế thong thả chạy ngang khúc Đầm Sen...";
      audio.setRain(0);

      dsStormTimer = setTimeout(() => {
        if (state.currentP3Sub === "p3SubC" && dsStep === 0) {
          triggerDamSenStorm();
        }
      }, 2200);
    }

    $("svgDoorProp").addEventListener("click", () => {
      if (pizzaPanDidDrag || !(filmTanaSeen && filmTableSeen)) return;
      audio.unlock();
      audio.sfxPop();
      showP3Sub("p3SubC");
    });

    $("btnDamSenNext").addEventListener("click", () => {
      audio.unlock();
      if (dsStep === 0) return;
      if (dsStep === 1) {
        dsStep = 2;
        audio.sfxPop();
        flashDamSenLightning();
        showDamSenThought(1);
        $("dsCaptionText").textContent =
          "Đứng giữa cơn mưa to ngay khúc Đầm Sen tối thui, trong đầu anh cứ rối bời nghĩ đủ thứ như vậy đó...";
        $("btnDamSenNext").textContent = "Tiếp tục";
      } else {
        audio.sfxPop();
        stopDamSenTimers();
        audio.setRain(0);
        showP3Sub("p3SubD", "Trời tạnh rồi...");
      }
    });

    // 3D: PHIM 2D · ĐẬU TRƯỚC CỬA NHÀ THẢO - TỎ TÌNH NGẠI NGÙNG (POV THẢO)
    let cfAccepted = false;

    $("svgConfessTung").addEventListener("click", () => {
      audio.unlock();
      audio.sfxPop();
      $("svgConfessTung").classList.add("done");
      $("cfThoughtCard").classList.toggle("hidden");
    });

    $("btnCloseCfThought").addEventListener("click", () => {
      audio.sfxPop();
      $("cfThoughtCard").classList.add("hidden");
    });

    $("btnAcceptLove").addEventListener("click", () => {
      if (cfAccepted) return;
      cfAccepted = true;
      audio.unlock();
      audio.sfxMatch();
      $("cfThoughtCard").classList.add("hidden");

      const stage = $("cfStage");
      stage.classList.remove("nodding");
      void stage.offsetWidth;
      stage.classList.add("nodding");

      $("cfFaceShy").classList.add("hidden");
      $("cfFaceHappy").classList.remove("hidden");
      $("svgConfessTung").classList.add("done");
      $("cfSpeechWrap").classList.add("thought-mode");
      $("cfSpeechText").textContent = "Vậy là mình quen nhau rồi á hả...";
      $("btnAcceptLove").classList.add("hidden");
      $("btnToPhase4").classList.remove("hidden");
      spawnHearts(26);
    });

    $("btnToPhase4").addEventListener("click", () => {
      audio.sfxPop();
      showScreen("screen4", 4);
    });

    actions.showP3Sub = showP3Sub;
    actions.openFilmScene = openFilmScene;
    actions.setPizzaPan = setPizzaPan;

    registerReset(() => {
      clearRideTimer();
      stopDamSenTimers();
      audio.setRain(0);
      audio.setCafe(0);
      cfAccepted = false;
      $("cfStage").classList.remove("nodding");
      $("cfFaceShy").classList.remove("hidden");
      $("cfFaceHappy").classList.add("hidden");
      $("cfThoughtCard").classList.add("hidden");
      $("svgConfessTung").classList.remove("done");
      $("cfSpeechWrap").classList.remove("thought-mode");
      $("cfSpeechText").textContent = "“Làm bạn gái anh nha...”";
      $("btnAcceptLove").classList.remove("hidden");
      $("btnToPhase4").classList.add("hidden");
      filmTanaSeen = false;
      filmTableSeen = false;
      pizzaBites = 0;
      pastaBites = 0;
      kombuSips = 0;
      $("sheetTana").classList.add("hidden");
      $("sheetTable").classList.add("hidden");
      $("svgTanaProp").classList.remove("done");
      $("svgTableProp").classList.remove("done");
      $("foodZoomHint").innerHTML = "Chạm trực tiếp vào <strong>Pizza</strong> và <strong>Mì cua</strong> để ăn mỗi thứ 1 nửa (nước cứ uống thoải mái nha).";
      syncFoodZoomUI();
      updatePizzaCaption();
      $("btnJulyStep2").classList.remove("hidden");
      $("btnJulyStep3").classList.remove("hidden");
      $("julyCard2").classList.add("hidden");
      $("failCard").classList.add("hidden");
      $("failResultBox").classList.add("hidden");
      $("btnSeeFail").classList.remove("hidden");
      $("btnToPizza").classList.add("hidden");
      showP3Sub("p3SubA", "Lần 2: Hẹn đi ăn Pizza");
    });
  });
})();
