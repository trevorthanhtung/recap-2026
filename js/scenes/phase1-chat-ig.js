(() => {
  "use strict";

  const { CHAT_TURNS, IG_CHAT_1, IG_CHAT_2, IG_CHAT_3, audio, app } = window.Recap;
  const { $, state, showScreen, actions, registerScene, registerReset } = app;

  registerScene(() => {
    // -----------------------------------------------------------------------
    // PHASE 1D: FACEBOOK HẸN HÒ CHAT
    // -----------------------------------------------------------------------
    let chatIdx = 0;
    let chatStarted = false;
    let pendingReply = null;
    let draftTimer = null;
    let waitingIgShare = false;
    const datingTimers = new Set();
    const igTimers = new Set();

    function scheduleTimer(bucket, fn, ms) {
      const id = setTimeout(() => {
        bucket.delete(id);
        fn();
      }, ms);
      bucket.add(id);
      return id;
    }

    function clearTimers(bucket) {
      bucket.forEach((id) => clearTimeout(id));
      bucket.clear();
    }

    function createTypingRow() {
      const row = document.createElement("div");
      row.className = "chat-row tung";

      const ava = document.createElement("div");
      ava.className = "chat-mini-ava";
      const img = document.createElement("img");
      img.src = getHisAvatarSrc();
      img.alt = "";
      ava.appendChild(img);

      const bub = document.createElement("div");
      bub.className = "bubble tung";
      const dots = document.createElement("div");
      dots.className = "typing-dots";
      dots.append(document.createElement("span"), document.createElement("span"), document.createElement("span"));
      bub.appendChild(dots);

      row.append(ava, bub);
      return row;
    }
    const chatLog = $("chatLog");
    const chatDraftBox = $("chatDraftBox");
    const chatDraftText = $("chatDraftText");
    const chatCaret = $("chatCaret");
    const btnChatSend = $("btnChatSend");
    const btnChatPlus = $("btnChatPlus");
    const igShareSheet = $("igShareSheet");

    function clearDraft() {
      clearInterval(draftTimer);
      pendingReply = null;
      chatDraftBox.classList.remove("ready");
      chatDraftText.textContent = "Nhắn tin...";
      chatCaret.classList.add("hidden");
      btnChatSend.disabled = true;
      btnChatSend.classList.remove("ready");
    }

    function typeIntoDraft(msgs) {
      clearInterval(draftTimer);
      const preview = msgs[0];
      let pos = 0;
      chatDraftBox.classList.add("ready");
      chatDraftText.textContent = "";
      chatCaret.classList.remove("hidden");

      draftTimer = setInterval(() => {
        pos++;
        const ch = preview[pos - 1];
        if (ch && ch !== " " && pos % 2 === 1) audio.sfxKey();
        chatDraftText.textContent = preview.slice(0, pos);
        if (pos >= preview.length) {
          clearInterval(draftTimer);
          pendingReply = msgs;
          btnChatSend.disabled = false;
          btnChatSend.classList.add("ready");
        }
      }, 34);
    }

    function setPlusReady(flag) {
      waitingIgShare = flag;
      btnChatPlus.disabled = !flag;
      btnChatPlus.classList.toggle("ready", flag);
      if (!flag) igShareSheet.classList.add("hidden");
    }

    function pushIgProfileCard() {
      const row = document.createElement("div");
      row.className = "chat-row thao";
      row.innerHTML =
        '<div class="ig-chat-card">' +
          '<div class="ig-chat-card-top">' +
            '<div class="ig-chat-card-ava"><img src="./assets/thao-avatar.jpg" alt="ntha_or" /></div>' +
            '<div><div class="ig-chat-card-name">ntha_or</div><div class="ig-chat-card-sub">Thao Nguyen</div></div>' +
          '</div>' +
          '<div class="ig-chat-card-foot">' +
            '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#e1306c" stroke-width="2.1"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/></svg>' +
            '<span>Instagram · Xem trang cá nhân</span>' +
          '</div>' +
        '</div>';
      chatLog.appendChild(row);
      chatLog.scrollTop = chatLog.scrollHeight;
    }

    btnChatPlus.addEventListener("click", () => {
      if (!waitingIgShare) return;
      audio.unlock();
      audio.sfxPop();
      igShareSheet.classList.toggle("hidden");
    });

    $("btnSendIgCard").addEventListener("click", () => {
      if (!waitingIgShare) return;
      audio.unlock();
      audio.sfxMsgSend();
      setPlusReady(false);
      pushIgProfileCard();
      scheduleTimer(datingTimers, () => {
        $("chatComposer").classList.add("hidden");
        $("btnToInstagram").classList.remove("hidden");
      }, 520);
    });

    function submitDraft() {
      if (!pendingReply) return;
      audio.unlock();
      const msgs = pendingReply;
      const currentTurn = CHAT_TURNS[chatIdx];
      clearDraft();
      msgs.forEach((msg, idx) => {
        scheduleTimer(datingTimers, () => {
          audio.sfxMsgSend();
          pushBubble("thao", msg);
        }, idx * 340);
      });
      chatIdx++;
      if (currentTurn && currentTurn.shareIgAfter) {
        scheduleTimer(datingTimers, () => setPlusReady(true), msgs.length * 340 + 280);
      } else {
        scheduleTimer(datingTimers, runChatTurn, msgs.length * 340 + 420);
      }
    }

    btnChatSend.addEventListener("click", submitDraft);
    chatDraftBox.addEventListener("click", submitDraft);

    function getHisAvatarSrc() {
      const img = $("chatHisImg");
      return (img && img.getAttribute("src")) || "./assets/tung-avatar.jpg";
    }

    function pushBubble(who, text, showAva = true) {
      const row = document.createElement("div");
      row.className = `chat-row ${who}`;

      if (who === "tung") {
        const ava = document.createElement("div");
        ava.className = `chat-mini-ava${showAva ? "" : " spacer"}`;
        const img = document.createElement("img");
        img.src = getHisAvatarSrc();
        img.alt = "";
        ava.appendChild(img);
        row.appendChild(ava);
      }

      const div = document.createElement("div");
      div.className = `bubble ${who}`;
      div.textContent = text;
      row.appendChild(div);
      chatLog.appendChild(row);
      chatLog.scrollTop = chatLog.scrollHeight;
    }

    function pushTimeDivider(label) {
      const div = document.createElement("div");
      div.className = "chat-time-divider";
      div.textContent = label;
      chatLog.appendChild(div);
      chatLog.scrollTop = chatLog.scrollHeight;
    }

    function sendTungMessages(msgs, onDone) {
      let i = 0;
      const next = () => {
        if (i >= msgs.length) { onDone(); return; }
        const row = createTypingRow();
        chatLog.appendChild(row);
        chatLog.scrollTop = chatLog.scrollHeight;

        scheduleTimer(datingTimers, () => {
          row.remove();
          audio.sfxMsgRecv();
          const isLast = i === msgs.length - 1;
          pushBubble("tung", msgs[i], isLast);
          i++;
          scheduleTimer(datingTimers, next, i < msgs.length ? 320 : 120);
        }, 580);
      };
      next();
    }

    function runChatTurn() {
      clearDraft();
      if (chatIdx >= CHAT_TURNS.length) {
        $("chatComposer").classList.add("hidden");
        $("btnToInstagram").classList.remove("hidden");
        return;
      }
      const turn = CHAT_TURNS[chatIdx];
      if (turn.time) pushTimeDivider(turn.time);

      sendTungMessages(turn.tung, () => {
        typeIntoDraft(turn.thao);
      });
    }

    $("btnChatBack").addEventListener("click", () => {
      audio.sfxPop();
      showScreen("screen1C", 1);
    });

    // -----------------------------------------------------------------------
    // PHASE 1E: INSTAGRAM (@ntha_or)
    // -----------------------------------------------------------------------
    let igFollowedBack = false;
    let igPart = 1;
    let igIdx = 0;
    let igChatStarted = false;
    let igPendingReply = null;
    let igDraftTimer = null;

    const igChatLog = $("igChatLog");
    const igDraftBox = $("igDraftBox");
    const igDraftText = $("igDraftText");
    const igCaret = $("igCaret");
    const btnIgSend = $("btnIgSend");

    function showIgView(viewId) {
      state.igView = viewId;
      ["igViewProfile", "igViewInbox", "igViewChat"].forEach((id) => {
        $(id)?.classList.toggle("active-view", id === viewId);
      });
      $("igBottomBar").classList.toggle("hidden", viewId === "igViewChat");
    }

    function clearIgDraft() {
      clearInterval(igDraftTimer);
      igPendingReply = null;
      igDraftBox.classList.remove("ready");
      igDraftText.textContent = "Nhắn tin...";
      igCaret.classList.add("hidden");
      btnIgSend.disabled = true;
      btnIgSend.classList.remove("ready");
    }

    function pushIgBubble(who, item, showAva = true) {
      const row = document.createElement("div");
      row.className = `chat-row ${who}`;

      if (who === "tung") {
        const ava = document.createElement("div");
        ava.className = `chat-mini-ava${showAva ? "" : " spacer"}`;
        const img = document.createElement("img");
        img.src = getHisAvatarSrc();
        img.alt = "";
        ava.appendChild(img);
        row.appendChild(ava);
      }

      const col = document.createElement("div");
      col.className = "ig-bubble-col";

      if (item.replyTo) {
        const ref = document.createElement("div");
        ref.className = "ig-reply-ref";
        ref.textContent = item.replyLabel || "Đã trả lời";
        const quote = document.createElement("div");
        quote.className = "ig-reply-quote";
        quote.textContent = item.replyTo;
        col.append(ref, quote);
      }

      const bub = document.createElement("div");
      bub.className = `bubble ${who === "thao" ? "ig-bubble-thao" : "tung"}`;
      bub.textContent = item.text;
      col.appendChild(bub);

      if (item.react) {
        scheduleTimer(igTimers, () => {
          if (!col.isConnected) return;
          const chip = document.createElement("div");
          chip.className = "ig-react-chip";
          chip.textContent = item.react;
          col.appendChild(chip);
          audio.sfxReact();
          igChatLog.scrollTop = igChatLog.scrollHeight;
        }, item.reactDelay || 550);
      }

      row.appendChild(col);
      igChatLog.appendChild(row);
      igChatLog.scrollTop = igChatLog.scrollHeight;
    }

    function sendIgTungMsgs(items, onDone) {
      let i = 0;
      const next = () => {
        if (i >= items.length) { onDone(); return; }
        const row = createTypingRow();
        igChatLog.appendChild(row);
        igChatLog.scrollTop = igChatLog.scrollHeight;

        scheduleTimer(igTimers, () => {
          row.remove();
          audio.sfxMsgRecv();
          const isLast = i === items.length - 1;
          pushIgBubble("tung", items[i], isLast);
          i++;
          scheduleTimer(igTimers, next, i < items.length ? 360 : 140);
        }, 520);
      };
      next();
    }

    function typeIntoIgDraft(items) {
      clearInterval(igDraftTimer);
      const preview = items[0].text;
      let pos = 0;
      igDraftBox.classList.add("ready");
      igDraftText.textContent = "";
      igCaret.classList.remove("hidden");

      igDraftTimer = setInterval(() => {
        pos++;
        const ch = preview[pos - 1];
        if (ch && ch !== " " && pos % 2 === 1) audio.sfxKey();
        igDraftText.textContent = preview.slice(0, pos);
        if (pos >= preview.length) {
          clearInterval(igDraftTimer);
          igPendingReply = items;
          btnIgSend.disabled = false;
          btnIgSend.classList.add("ready");
        }
      }, 30);
    }

    function runIgTurn() {
      clearIgDraft();
      const list = igPart === 1 ? IG_CHAT_1 : igPart === 2 ? IG_CHAT_2 : IG_CHAT_3;

      if (igIdx >= list.length) {
        if (igPart === 1) {
          scheduleTimer(igTimers, () => $("igInterlude").classList.remove("hidden"), 1300);
        } else if (igPart === 2) {
          $("igComposer").classList.add("hidden");
          $("btnToPhase2").classList.remove("hidden");
        } else {
          $("igComposer").classList.add("hidden");
          $("btnToJuly25").classList.remove("hidden");
        }
        return;
      }

      const turn = list[igIdx];
      if (turn.time) {
        const div = document.createElement("div");
        div.className = "chat-time-divider";
        div.textContent = turn.time;
        igChatLog.appendChild(div);
        igChatLog.scrollTop = igChatLog.scrollHeight;
      }

      sendIgTungMsgs(turn.tung, () => {
        if (!turn.thao) {
          igIdx++;
          scheduleTimer(igTimers, runIgTurn, 360);
        } else {
          typeIntoIgDraft(turn.thao);
        }
      });
    }

    function submitIgDraft() {
      if (!igPendingReply) return;
      audio.unlock();
      const items = igPendingReply;
      clearIgDraft();
      items.forEach((item, idx) => {
        scheduleTimer(igTimers, () => {
          audio.sfxMsgSend();
          pushIgBubble("thao", item);
        }, idx * 340);
      });
      igIdx++;
      scheduleTimer(igTimers, runIgTurn, items.length * 340 + 440);
    }

    btnIgSend.addEventListener("click", submitIgDraft);
    igDraftBox.addEventListener("click", submitIgDraft);

    $("btnToInstagram").addEventListener("click", () => {
      audio.unlock();
      audio.sfxPop();
      showIgView("igViewProfile");
      showScreen("screen1E", 1);
    });

    $("btnIgBack").addEventListener("click", () => {
      audio.sfxPop();
      showScreen("screen1D", 1);
    });

    function openIgDirectChat() {
      $("igDmBadge").classList.add("hidden");
      showIgView("igViewChat");
      if (!igChatStarted) {
        igChatStarted = true;
        igPart = 1;
        igIdx = 0;
        runIgTurn();
      }
    }

    $("btnIgFollow").addEventListener("click", () => {
      audio.unlock();
      audio.primeIosNotif();
      audio.sfxPop();
      if (igFollowedBack) return;
      igFollowedBack = true;
      const btn = $("btnIgFollow");
      btn.classList.add("following");
      btn.textContent = "Đang theo dõi";
      $("igFollowersCount").textContent = "29";
      $("btnIgMsgProfile").disabled = false;
      scheduleTimer(igTimers, () => {
        audio.playIosNotif().then((ok) => { if (!ok) audio.sfxMsgRecv(); });
        $("igDmBadge").classList.remove("hidden");
      }, 520);
    });

    $("btnIgMsgProfile").addEventListener("click", () => {
      if (!igFollowedBack) return;
      audio.unlock();
      audio.sfxPop();
      openIgDirectChat();
    });

    $("btnIgOpenInbox").addEventListener("click", () => {
      audio.unlock();
      if (!igFollowedBack) {
        audio.sfxFail();
        const followBtn = $("btnIgFollow");
        followBtn.classList.remove("shake");
        void followBtn.offsetWidth;
        followBtn.classList.add("shake");
        return;
      }
      audio.sfxPop();
      $("igDmBadge").classList.add("hidden");
      showIgView("igViewInbox");
    });

    $("btnIgInboxBack").addEventListener("click", () => {
      audio.sfxPop();
      showIgView("igViewProfile");
    });

    $("btnIgOpenChat").addEventListener("click", () => {
      audio.unlock();
      audio.sfxPop();
      openIgDirectChat();
    });

    $("btnIgChatBack").addEventListener("click", () => {
      audio.sfxPop();
      if (igPart === 3) {
        clearTimers(igTimers);
        clearIgDraft();
        actions.showP3Sub?.("p3SubA");
        showScreen("screen3", 3);
      } else {
        showIgView("igViewInbox");
      }
    });

    const continueFromInterlude = () => {
      if ($("igInterlude").classList.contains("hidden")) return;
      audio.sfxPop();
      clearTimers(igTimers);
      clearIgDraft();
      $("igInterlude").classList.add("hidden");
      $("igStatusTime").textContent = "21:14";
      igChatLog.innerHTML = "";
      igPart = 2;
      igIdx = 0;
      runIgTurn();
    };
    $("igInterlude").addEventListener("click", continueFromInterlude);
    $("igInterlude").addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        continueFromInterlude();
      }
    });

    $("btnToPhase2").addEventListener("click", () => {
      audio.unlock();
      audio.sfxPop();
      showScreen("screen2", 2);
    });

    $("btnToJuly25").addEventListener("click", () => {
      audio.unlock();
      audio.sfxPop();
      showScreen("screen3", 3);
      actions.showP3Sub?.("p3SubB");
    });

    actions.startDatingChat = () => {
      if (!chatStarted) {
        chatStarted = true;
        runChatTurn();
      }
    };
    actions.showIgView = showIgView;
    actions.openIgPart3 = () => {
      clearTimers(igTimers);
      clearIgDraft();
      $("igInterlude").classList.add("hidden");
      $("igStatusTime").textContent = "20:15";
      igChatLog.innerHTML = "";
      igPart = 3;
      igIdx = 0;
      igChatStarted = true;
      $("igComposer").classList.remove("hidden");
      $("btnToPhase2").classList.add("hidden");
      $("btnToJuly25").classList.add("hidden");
      showIgView("igViewChat");
      showScreen("screen1E", 1);
      runIgTurn();
    };

    registerReset(() => {
      clearTimers(datingTimers);
      clearTimers(igTimers);
      chatIdx = 0;
      chatStarted = false;
      chatLog.querySelectorAll(".chat-row, .chat-time-divider").forEach((el) => el.remove());
      clearDraft();
      setPlusReady(false);
      $("chatComposer").classList.remove("hidden");
      $("btnToInstagram").classList.add("hidden");

      const igFollow = $("btnIgFollow");
      igFollowedBack = false;
      igFollow.classList.remove("following", "shake");
      igFollow.textContent = "Theo dõi lại";
      $("btnIgMsgProfile").disabled = true;
      $("igFollowersCount").textContent = "28";
      $("igStatusTime").textContent = "15:56";
      $("igDmBadge").classList.add("hidden");
      igPart = 1;
      igIdx = 0;
      igChatStarted = false;
      clearIgDraft();
      igChatLog.innerHTML = "";
      $("igInterlude").classList.add("hidden");
      $("igComposer").classList.remove("hidden");
      $("btnToPhase2").classList.add("hidden");
      $("btnToJuly25").classList.add("hidden");
      showIgView("igViewProfile");
    });
  });
})();
