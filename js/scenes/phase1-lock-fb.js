(() => {
  "use strict";

  const { audio, app } = window.Recap;
  const { $, showScreen, actions, registerScene, registerReset } = app;

  registerScene(() => {
    let notifTimer = null;

    function triggerLockNotif(delay = 500) {
      const notif = $("iosNotif");
      notif.classList.remove("show");
      clearTimeout(notifTimer);
      notifTimer = setTimeout(() => {
        notif.classList.add("show");
        audio.playIosNotif();
      }, delay);
    }

    const wakeScreen = () => {
      if ($("wakeOverlay").classList.contains("awake")) return;
      audio.unlock();
      audio.primeIosNotif();
      $("wakeOverlay").classList.add("awake");
      triggerLockNotif(480);
    };
    $("wakeOverlay").addEventListener("click", wakeScreen);
    $("wakeOverlay").addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        wakeScreen();
      }
    });

    $("iosNotif").addEventListener("click", () => {
      audio.unlock();
      showScreen("screen1B", 1);
    });

    const openDating = () => {
      audio.unlock();
      audio.sfxPop();
      showScreen("screen1C", 1);
    };
    $("btnOpenDating").addEventListener("click", openDating);
    $("btnOpenDatingInFeed").addEventListener("click", openDating);
    $("btnMenuDating").addEventListener("click", openDating);
    $("btnDatingBack").addEventListener("click", () => {
      audio.sfxPop();
      showScreen("screen1B", 1);
    });

    const FB_VIEWS = {
      home: "fbViewHome",
      video: "fbViewVideo",
      notif: "fbViewNotif",
      menu: "fbViewMenu"
    };

    function switchFbTab(tabKey) {
      Object.entries(FB_VIEWS).forEach(([key, viewId]) => {
        $(viewId)?.classList.toggle("active-view", key === tabKey);
      });
      document.querySelectorAll("[data-fb-tab]").forEach((btn) => {
        btn.classList.toggle("active-tab", btn.dataset.fbTab === tabKey);
      });
    }

    document.querySelectorAll("[data-fb-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.unlock();
        audio.sfxPop();
        switchFbTab(btn.dataset.fbTab);
      });
    });

    $("btnFbLogout").addEventListener("click", () => {
      audio.unlock();
      audio.sfxPop();
      switchFbTab("home");
      showScreen("screen1A", 1);
      triggerLockNotif(550);
    });

    document.querySelectorAll(".btn-fb-like").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.unlock();
        audio.sfxPop();
        btn.classList.toggle("liked");
      });
    });

    actions.triggerLockNotif = triggerLockNotif;
    actions.switchFbTab = switchFbTab;

    registerReset(() => {
      clearTimeout(notifTimer);
      notifTimer = null;
      switchFbTab("home");
    });
  });
})();
