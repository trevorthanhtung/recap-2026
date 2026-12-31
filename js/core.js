(() => {
  "use strict";

  const Recap = (window.Recap = window.Recap || {});

  const state = {
    phase: 1,
    screenId: "screen1A",
    currentP3Sub: "p3SubA",
    filmStep: "pickup",
    pizzaPanIdx: 0,
    igView: "igViewProfile"
  };

  const $ = (id) => document.getElementById(id);
  const sceneInits = [];
  const resetHooks = [];
  const actions = {};

  function showScreen(id, phaseNum) {
    state.screenId = id;
    state.phase = phaseNum;
    document.querySelectorAll(".screen").forEach((s) => {
      s.classList.toggle("active", s.id === id);
    });

    const hudTop = $("hudTop");
    const s3 = $("screen3");
    const isCleanScreen =
      phaseNum <= 2 ||
      phaseNum >= 4 ||
      (phaseNum === 3 &&
        s3 &&
        (s3.classList.contains("july-mode") || s3.classList.contains("film-mode")));
    if (hudTop) hudTop.classList.toggle("hidden-hud", isCleanScreen);

    document.querySelectorAll(".prog-seg").forEach((seg) => {
      const sp = Number(seg.dataset.phase);
      seg.classList.toggle("done", sp < phaseNum);
      seg.classList.toggle("active", sp === phaseNum);
    });

    if (phaseNum !== 3 || (state.currentP3Sub !== "p3SubB" && state.currentP3Sub !== "p3SubC")) {
      Recap.audio.setRain(0);
    }
    if (phaseNum !== 3 || state.currentP3Sub !== "p3SubB" || state.filmStep !== "pizza") {
      Recap.audio.setCafe(0);
    }
    const vtauVid = $("vtauVideo");
    if (vtauVid) {
      if (phaseNum === 4 && !vtauVid.classList.contains("hidden")) {
        if (vtauVid.readyState === 0) vtauVid.load();
        vtauVid.play().catch(() => {});
      } else if (!vtauVid.paused) {
        vtauVid.pause();
      }
    }
    if (phaseNum === 6) {
      actions.enterFinale?.();
    } else {
      actions.leaveFinale?.();
    }
  }

  function updateMuteIcons() {
    const muted = Recap.audio.muted;
    document.querySelectorAll(".icon-audio-svg").forEach((svg) => {
      svg.innerHTML = muted
        ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line>'
        : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>';
    });
  }

  function resetAll() {
    Recap.clearHearts?.();
    resetHooks.forEach((fn) => fn());
    showScreen("screen1A", 1);
    actions.triggerLockNotif?.(550);
  }

  async function loadIncludes(root) {
    for (let depth = 0; depth < 3; depth++) {
      const nodes = Array.from(root.querySelectorAll("[data-include]"));
      if (!nodes.length) return;
      const htmls = await Promise.all(
        nodes.map(async (el) => {
          const url = el.getAttribute("data-include");
          const res = await fetch(url, { cache: "no-store" });
          if (!res.ok) throw new Error(`Không tải được ${url} (${res.status})`);
          return res.text();
        })
      );
      nodes.forEach((el, idx) => {
        const range = document.createRange();
        range.selectNode(el);
        el.replaceWith(range.createContextualFragment(htmls[idx]));
      });
    }
  }

  function jumpToShortcut(name) {
    const key = String(name || "").toLowerCase();
    const wake = $("wakeOverlay");
    if (wake && key !== "lock") wake.classList.add("awake");
    const routes = {
      lock: () => showScreen("screen1A", 1),
      fb: () => showScreen("screen1B", 1),
      dating: () => showScreen("screen1C", 1),
      chat: () => {
        showScreen("screen1D", 1);
        actions.startDatingChat?.();
      },
      ig: () => {
        actions.showIgView?.("igViewProfile");
        showScreen("screen1E", 1);
      },
      cinema: () => showScreen("screen2", 2),
      july: () => {
        showScreen("screen3", 3);
        actions.showP3Sub?.("p3SubA");
      },
      pickup: () => {
        showScreen("screen3", 3);
        actions.showP3Sub?.("p3SubB");
        actions.openFilmScene?.("pickup");
      },
      pizza: () => {
        showScreen("screen3", 3);
        actions.showP3Sub?.("p3SubB");
        actions.openFilmScene?.("pizza");
      },
      rain: () => {
        showScreen("screen3", 3);
        actions.showP3Sub?.("p3SubC", "Cơn mưa bất chợt...");
      },
      confess: () => {
        showScreen("screen3", 3);
        actions.showP3Sub?.("p3SubD", "Trời tạnh rồi...");
      },
      p4: () => showScreen("screen4", 4),
      p6: () => showScreen("screen6", 6)
    };
    if (routes[key]) routes[key]();
  }

  function restoreLiveView() {
    const paramScene = new URLSearchParams(window.location.search).get("scene");
    if (paramScene) {
      jumpToShortcut(paramScene);
      return;
    }
    try {
      const raw = sessionStorage.getItem("__recap_live_view");
      if (!raw) return;
      sessionStorage.removeItem("__recap_live_view");
      const snap = JSON.parse(raw);
      if (snap.awake) $("wakeOverlay")?.classList.add("awake");
      if (!snap.screenId || snap.screenId === "screen1A") return;
      showScreen(snap.screenId, snap.phase || 1);
      if (snap.screenId === "screen1E" && snap.igView) {
        actions.showIgView?.(snap.igView);
      }
      if (snap.screenId === "screen3" && snap.currentP3Sub) {
        actions.showP3Sub?.(snap.currentP3Sub);
        if (snap.currentP3Sub === "p3SubB" && snap.filmStep) {
          actions.openFilmScene?.(snap.filmStep);
          if (snap.filmStep === "pizza" && snap.pizzaPanIdx) {
            actions.setPizzaPan?.(snap.pizzaPanIdx, false);
          }
        }
      }
    } catch {}
  }

  async function boot() {
    const shell = $("phoneShell");
    try {
      await loadIncludes(shell);
    } catch (err) {
      console.error(err);
      const box = document.createElement("div");
      box.style.cssText =
        "position:relative;z-index:99;padding:32px 24px;color:#fff;font-family:system-ui,sans-serif;line-height:1.6;";
      box.innerHTML =
        "<strong>Cần mở qua Dev Server để tải từng cảnh riêng:</strong><br/>" +
        "Chạy lệnh <code>node dev.js</code> trong thư mục RECAP rồi mở <code>http://localhost:3001</code>.";
      shell.appendChild(box);
      return;
    }

    document.querySelectorAll(".prog-seg").forEach((seg) => {
      seg.addEventListener("click", () => {
        Recap.audio.unlock();
        const p = Number(seg.dataset.phase);
        if (p === 1) showScreen("screen1C", 1);
        else showScreen(`screen${p}`, p);
      });
    });

    document.querySelectorAll(".btn-mute-sync").forEach((btn) => {
      btn.addEventListener("click", () => {
        Recap.audio.setMuted(!Recap.audio.muted);
        updateMuteIcons();
      });
    });

    Recap.applyConfig();
    Recap.initModal();
    Recap.startCanvas();
    sceneInits.forEach((fn) => fn());
    restoreLiveView();
  }

  Recap.app = {
    $,
    state,
    actions,
    showScreen,
    updateMuteIcons,
    resetAll,
    jumpToShortcut,
    registerScene: (fn) => sceneInits.push(fn),
    registerReset: (fn) => resetHooks.push(fn)
  };

  window.go = jumpToShortcut;

  function loadFontsDeferred() {
    if (document.getElementById("__recapFonts")) return;
    const link = document.createElement("link");
    link.id = "__recapFonts";
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700&family=Inter:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap";
    document.head.appendChild(link);
  }

  if (document.readyState === "complete") {
    boot();
    setTimeout(loadFontsDeferred, 120);
  } else {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
    window.addEventListener("load", () => setTimeout(loadFontsDeferred, 120), { once: true });
  }
})();
