(() => {
  "use strict";

  const Recap = (window.Recap = window.Recap || {});

  const STORAGE_KEY = "recap_2026_thao_pov_v2";

  const DEFAULT_CFG = {
    hisName: "Thanh Tùng",
    herName: "Nguyên Thảo",
    hisAge: "21",
    hisBio: "Đang tìm một người đi xem phim & ăn pizza cùng",
    hisAvatarUrl: "./assets/tung-avatar.jpg",
    p2: "sau mấy tháng nhắn tin tưởng chừng chỉ là cho vui vậy mà giờ đây 2 đứa mình đã gặp nhau ngoài đời thật rồi ha =)))\nlần đầu anh đi chơi buổi trưa z luôn á trải nghiệm khá mệc nhưng mà vui vì đi với em <3",
    p3: "Trời cũng vừa tạnh rồi... lần này anh chuẩn bị nghiêm túc lắm, cho anh cơ hội ở bên chăm sóc em nhé.",
    p4: "Dù không đúng ngày nhưng vẫn đón được sinh nhật đầu tiên trọn vẹn cùng nhau.",
    p6: "Cảm ơn Thảo vì đã cùng anh đi qua một năm 2026 thật đáng nhớ. Chạm lên bầu trời để bắn thêm pháo bông nha!"
  };

  const CHAT_TURNS = [
    {
      time: "07/02/2026 · 14:24",
      tung: ["hi", "cho anh làm quen nha"],
      thao: ["dạ"]
    },
    {
      tung: ["anh k5 ở bình tân học tdtu á"],
      thao: ["em k6 huflit", "ở tân bình á"]
    },
    {
      tung: ["cho anh xin fb iii"],
      thao: ["em dùng ig á"],
      shareIgAfter: true
    }
  ];

  // Instagram DM Part 1 (07/02/2026 - POV Thảo: Tùng trái, Thảo phải)
  const IG_CHAT_1 = [
    {
      time: "07/02/2026 · 15:56",
      tung: [{ text: "hi èmm nha" }, { text: "hé lu" }],
      thao: [{ text: "hii anh" }, { text: "sori anh nhaa" }, { text: "em đang làm nail:)" }]
    },
    {
      tung: [{ text: "khommm saoo", react: "❤️", reactDelay: 1150 }, { text: "h anh cx cbi ii chơi gòi á =))" }],
      thao: [{ text: "sướng troiii" }, { text: ":)))" }]
    },
    {
      tung: [{ text: "douuu xiu choa coi thử =))", replyTo: "em đang làm nail:)", replyLabel: "Đã trả lời bạn" }],
      thao: [{ text: "dạ okiiii", react: "😂", reactDelay: 520 }]
    }
  ];

  // Instagram DM Part 2 (Đầu tháng 6/2026 - Rủ đi coi Ma Xó ở Lotte Cộng Hòa 14h 8/6/2026)
  const IG_CHAT_2 = [
    {
      time: "06/06/2026 · 21:14",
      tung: [{ text: "thế nào em rảnh áaa" }, { text: "đi coi ma xó" }, { text: "gì gì nè =))" }],
      thao: [{ text: "để g coi lịch lun kkk" }]
    },
    {
      tung: [{ text: "lẹ lẹee =)))" }, { text: "sợ quá thì cứ nói anh nhá" }, { text: "để anh che mắt" }],
      thao: [
        { text: "em hong có sợ", replyTo: "sợ quá thì cứ nói anh nhá", replyLabel: "Bạn đã trả lời" },
        { text: ":))" },
        { text: "coi trưa hà" },
        { text: "đi tối mưa:)" }
      ]
    },
    {
      tung: [
        { text: "anh sao cx đc" },
        { text: "miễn ko phải là sánggg" }
      ],
      thao: [
        { text: "vậy 14h 8/6 nha" },
        { text: "coi ở lotte cộng hòa á" }
      ]
    }
  ];

  // Instagram DM Part 3 (Tối 24/07 - Rủ tối Thứ Bảy 25/07 đi ăn Pizza Có Tâm tạo bất ngờ)
  const IG_CHAT_3 = [
    {
      time: "24/07/2026 · 20:15",
      tung: [
        { text: "tối mai thứ 7 em có bận gì hong" },
        { text: "đi ăn tối với anh nha" }
      ],
      thao: [
        { text: "dạ tối thứ 7 em rảnh á" },
        { text: "mà mình đi ăn gì z anh" }
      ]
    },
    {
      tung: [
        { text: "bí mật nha =))" },
        { text: "có quán pizza gần nhà anh ngon lắm" },
        { text: "tối mai anh qua đón em" }
      ],
      thao: [
        { text: "okiii hẹn anh tối thứ 7 nha" }
      ]
    }
  ];

  const MODAL_FIELDS = [
    { row: [
      { key: "hisName", label: "Tên anh" },
      { key: "herName", label: "Tên em" }
    ]},
    { row: [
      { key: "hisAge", label: "Tuổi anh" },
      { key: "hisAvatarUrl", label: "Link ảnh đại diện (tùy chọn)", placeholder: "https://..." }
    ]},
    { key: "p2", label: "Phase 2 · Lần đầu xem phim", textarea: true },
    { key: "p3", label: "Phase 3 · Lời tỏ tình", textarea: true },
    { key: "p4", label: "Phase 4 · Sinh nhật đầu tiên", textarea: true },
    { key: "p6", label: "Phase 5 · Lời chúc cuối năm", textarea: true }
  ];

  function encodeCfg(obj) {
    try {
      const bytes = new TextEncoder().encode(JSON.stringify(obj));
      let bin = "";
      bytes.forEach((b) => (bin += String.fromCharCode(b)));
      return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    } catch {
      return "";
    }
  }

  function decodeCfg(hash) {
    try {
      const clean = hash.replace(/^#data=/, "");
      if (!clean) return null;
      let b64 = clean.replace(/-/g, "+").replace(/_/g, "/");
      while (b64.length % 4) b64 += "=";
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return { ...DEFAULT_CFG, ...JSON.parse(new TextDecoder().decode(bytes)) };
    } catch {
      return null;
    }
  }

  function isSafeImageUrl(url) {
    const trimmed = String(url || "").trim();
    if (!trimmed) return false;
    return /^(https?:\/\/|\/|\.\/|\.\.\/)/i.test(trimmed);
  }

  function loadCfg() {
    if (window.location.hash.startsWith("#data=")) {
      const fromHash = decodeCfg(window.location.hash);
      if (fromHash) return fromHash;
    }
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return { ...DEFAULT_CFG, ...JSON.parse(saved) };
    } catch {}
    return { ...DEFAULT_CFG };
  }

  let cfg = loadCfg();

  const shortName = (full) => {
    const parts = String(full || "").trim().split(/\s+/);
    return parts[parts.length - 1] || full;
  };

  function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  function applyConfig() {
    const hisShort = shortName(cfg.hisName);
    const herShort = shortName(cfg.herName);
    const pair = `${hisShort} & ${herShort}`;

    document.title = `Recap 2026: ${pair}`;
    setText("hudCouple", `2026 · ${pair}`);
    setText("ticketCouple", pair);
    setText("datingForHer", herShort);
    const herFbName = herShort.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
    setText("infeedHerName", herFbName);
    setText("cardHisNameAge", `${cfg.hisName}, ${cfg.hisAge}`);
    setText("chatHisName", cfg.hisName);
    setText("chatIntroName", cfg.hisName);
    setText("matchHisName", cfg.hisName);
    setText("p2Text", cfg.p2);
    setText("p3Text", cfg.p3);
    setText("p4Text", cfg.p4);
    setText("p6Text", cfg.p6);

    const box = document.getElementById("tungAvatarBox");
    const svg = document.getElementById("tungDefaultSvg");
    if (!box || !svg) return;
    const existingImg = box.querySelector("img");
    if (existingImg) existingImg.remove();

    const avatarSrc = isSafeImageUrl(cfg.hisAvatarUrl) ? cfg.hisAvatarUrl.trim() : DEFAULT_CFG.hisAvatarUrl;
    ["matchHisImg", "chatHisImg", "chatIntroImg", "igTungAvaImg", "igInboxTungImg", "igChatTungImg"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.src = avatarSrc;
    });

    if (isSafeImageUrl(avatarSrc)) {
      const img = document.createElement("img");
      img.loading = "lazy";
      img.decoding = "async";
      img.src = avatarSrc;
      img.alt = cfg.hisName;
      img.onerror = () => {
        img.remove();
        svg.style.display = "block";
      };
      svg.style.display = "none";
      box.appendChild(img);
    } else {
      svg.style.display = "block";
    }
  }

  // Toast & Share URL
  let toastTimer = null;
  function showToast(msg) {
    const toastEl = document.getElementById("toast");
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
  }

  function copyShareUrl() {
    const base = window.location.href.split("#")[0];
    const url = `${base}#data=${encodeCfg(cfg)}`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(
        () => showToast("Đã sao chép link chia sẻ ♥"),
        () => fallbackCopy(url)
      );
      return;
    }
    fallbackCopy(url);
  }

  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast("Đã sao chép link chia sẻ ♥");
    } catch {
      showToast("Không thể sao chép tự động");
    }
    document.body.removeChild(ta);
  }

  // Customization Modal
  function createFieldEl(f) {
    const wrap = document.createElement("div");
    wrap.className = "field";

    const label = document.createElement("label");
    label.setAttribute("for", `cfg_${f.key}`);
    label.textContent = f.label;

    const input = document.createElement(f.textarea ? "textarea" : "input");
    input.id = `cfg_${f.key}`;
    input.dataset.cfgKey = f.key;
    input.value = cfg[f.key] ?? "";
    if (f.placeholder) input.placeholder = f.placeholder;

    wrap.append(label, input);
    return wrap;
  }

  function renderModalFields() {
    const body = document.getElementById("modalBody");
    if (!body) return;
    body.innerHTML = "";
    MODAL_FIELDS.forEach((item) => {
      if (item.row) {
        const row = document.createElement("div");
        row.className = "field-row";
        item.row.forEach((f) => row.appendChild(createFieldEl(f)));
        body.appendChild(row);
      } else {
        body.appendChild(createFieldEl(item));
      }
    });
  }

  function initModal() {
    const modal = document.getElementById("editModal");
    if (!modal) return;

    const openModal = () => {
      renderModalFields();
      modal.classList.add("open");
      modal.setAttribute("aria-hidden", "false");
    };

    const closeModal = () => {
      modal.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
    };

    const readFormToCfg = () => {
      modal.querySelectorAll("[data-cfg-key]").forEach((el) => {
        const key = el.dataset.cfgKey;
        const val = el.value.trim();
        cfg[key] = val || (key === "hisAvatarUrl" ? "" : DEFAULT_CFG[key]);
      });
    };

    document.querySelectorAll(".btn-edit-open").forEach((btn) => {
      btn.addEventListener("click", openModal);
    });
    document.getElementById("btnCloseModal")?.addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });

    document.getElementById("btnSaveConfig")?.addEventListener("click", () => {
      readFormToCfg();
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
      } catch {}
      applyConfig();
      closeModal();
      showToast("Đã lưu thay đổi ♥");
    });

    document.getElementById("btnCopyShare")?.addEventListener("click", () => {
      readFormToCfg();
      applyConfig();
      copyShareUrl();
    });
  }

  Recap.DEFAULT_CFG = DEFAULT_CFG;
  Recap.CHAT_TURNS = CHAT_TURNS;
  Recap.IG_CHAT_1 = IG_CHAT_1;
  Recap.IG_CHAT_2 = IG_CHAT_2;
  Recap.IG_CHAT_3 = IG_CHAT_3;
  Recap.getCfg = () => cfg;
  Recap.applyConfig = applyConfig;
  Recap.showToast = showToast;
  Recap.copyShareUrl = copyShareUrl;
  Recap.initModal = initModal;
})();
