(() => {
  "use strict";

  const { audio, spawnHearts, app } = window.Recap;
  const { $, showScreen, actions, registerScene, registerReset } = app;

  registerScene(() => {
    const swipeCard = $("swipeCard");
    const swipeActions = $("swipeActions");
    const btnSwipeLeft = $("btnSwipeLeft");
    const btnSwipeRight = $("btnSwipeRight");
    let dragStartX = 0;
    let dragX = 0;
    let draggingCard = false;
    let swiped = false;
    let nopeDropped = false;
    let matchTimer = null;
    let nopeTimer = null;

    function completeSwipeRight() {
      if (swiped) return;
      swiped = true;
      draggingCard = false;
      audio.unlock();
      swipeCard.classList.add("animating");
      swipeCard.style.transform = "translateX(420px) rotate(22deg)";
      swipeCard.style.opacity = "0";
      audio.sfxMatch();
      spawnHearts(18);
      clearTimeout(matchTimer);
      matchTimer = setTimeout(() => $("matchOverlay").classList.remove("hidden"), 320);
    }

    function bounceSwipeLeft() {
      audio.unlock();
      swipeCard.classList.add("animating");
      swipeCard.style.transform = "translateX(0) rotate(0deg)";
      swipeCard.classList.remove("shake");
      void swipeCard.offsetWidth;
      swipeCard.classList.add("shake");
      audio.sfxFail();
    }

    function dropNopeButton() {
      if (nopeDropped) return;
      nopeDropped = true;
      audio.unlock();
      audio.sfxFail();
      btnSwipeLeft.classList.add("falling");
      clearTimeout(nopeTimer);
      nopeTimer = setTimeout(() => {
        btnSwipeLeft.classList.remove("falling");
        btnSwipeLeft.classList.add("gone");
        swipeActions.classList.add("only-like");
        btnSwipeRight.classList.add("expanded");
      }, 360);
    }

    swipeCard.addEventListener("pointerdown", (e) => {
      if (swiped) return;
      draggingCard = true;
      dragStartX = e.clientX;
      dragX = 0;
      swipeCard.classList.remove("animating");
      try { swipeCard.setPointerCapture(e.pointerId); } catch {}
    });

    swipeCard.addEventListener("pointermove", (e) => {
      if (!draggingCard || swiped) return;
      dragX = e.clientX - dragStartX;
      swipeCard.style.transform = `translateX(${dragX}px) rotate(${dragX * 0.06}deg)`;
    });

    const endCardDrag = (e) => {
      if (!draggingCard) return;
      draggingCard = false;
      if (e && e.type === "pointerup" && dragX > 85) completeSwipeRight();
      else if (e && e.type === "pointerup" && dragX < -65) bounceSwipeLeft();
      else {
        swipeCard.classList.add("animating");
        swipeCard.style.transform = "translateX(0) rotate(0deg)";
      }
    };

    swipeCard.addEventListener("pointerup", endCardDrag);
    swipeCard.addEventListener("pointercancel", endCardDrag);

    btnSwipeRight.addEventListener("click", completeSwipeRight);
    btnSwipeLeft.addEventListener("click", dropNopeButton);

    $("btnGoChat").addEventListener("click", () => {
      audio.unlock();
      audio.sfxPop();
      $("matchOverlay").classList.add("hidden");
      showScreen("screen1D", 1);
      actions.startDatingChat?.();
    });

    registerReset(() => {
      clearTimeout(matchTimer);
      clearTimeout(nopeTimer);
      matchTimer = null;
      nopeTimer = null;
      draggingCard = false;
      swiped = false;
      swipeCard.classList.remove("animating", "shake");
      swipeCard.style.transform = "";
      swipeCard.style.opacity = "";
      nopeDropped = false;
      btnSwipeLeft.classList.remove("falling", "gone");
      swipeActions.classList.remove("only-like");
      btnSwipeRight.classList.remove("expanded");
      $("matchOverlay").classList.add("hidden");
    });
  });
})();
