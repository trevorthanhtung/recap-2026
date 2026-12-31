(() => {
  "use strict";

  const { audio, app } = window.Recap;
  const { $, showScreen, registerScene, registerReset } = app;

  registerScene(() => {
    const tearSlider = $("tearSlider");
    const tearThumb = $("tearThumb");
    const ticketStub = $("ticketStub");
    let tearDragging = false;
    let tearStartX = 0;
    let ticketTorn = false;
    let tearTimer = null;

    function completeTicketTear() {
      if (ticketTorn) return;
      ticketTorn = true;
      const maxX = Math.max(0, tearSlider.clientWidth - tearThumb.offsetWidth - 8);
      tearThumb.style.transform = `translateX(${maxX}px)`;
      ticketStub.classList.add("torn");
      audio.sfxRip();
      $("p2Subtitle").textContent = "Đã soát vé đôi — chúc hai đứa xem phim vui vẻ";
      clearTimeout(tearTimer);
      tearTimer = setTimeout(() => {
        tearSlider.classList.add("hidden");
        $("cinemaCaption").classList.remove("hidden");
      }, 450);
    }

    tearThumb.addEventListener("pointerdown", (e) => {
      if (ticketTorn) return;
      audio.unlock();
      tearDragging = true;
      tearStartX = e.clientX;
      try { tearThumb.setPointerCapture(e.pointerId); } catch {}
    });

    tearThumb.addEventListener("pointermove", (e) => {
      if (!tearDragging || ticketTorn) return;
      const maxX = Math.max(1, tearSlider.clientWidth - tearThumb.offsetWidth - 8);
      const dx = Math.max(0, Math.min(maxX, e.clientX - tearStartX));
      tearThumb.style.transform = `translateX(${dx}px)`;
      if (dx / maxX >= 0.78) {
        tearDragging = false;
        completeTicketTear();
      }
    });

    const endTearDrag = () => {
      if (!tearDragging || ticketTorn) return;
      tearDragging = false;
      tearThumb.style.transition = "transform 0.25s ease";
      tearThumb.style.transform = "translateX(0)";
      setTimeout(() => (tearThumb.style.transition = ""), 260);
    };

    tearThumb.addEventListener("pointerup", endTearDrag);
    tearThumb.addEventListener("pointercancel", endTearDrag);

    $("btnLotteBack").addEventListener("click", () => {
      audio.sfxPop();
      showScreen("screen1E", 1);
    });

    $("btnToPhase3").addEventListener("click", () => {
      audio.sfxPop();
      showScreen("screen3", 3);
    });

    registerReset(() => {
      clearTimeout(tearTimer);
      tearTimer = null;
      tearDragging = false;
      ticketTorn = false;
      tearThumb.style.transition = "";
      tearThumb.style.transform = "translateX(0)";
      ticketStub.classList.remove("torn");
      tearSlider.classList.remove("hidden");
      $("cinemaCaption").classList.add("hidden");
      $("p2Subtitle").textContent = "Lần đầu đi xem phim cùng nhau · kéo để soát vé";
    });
  });
})();
