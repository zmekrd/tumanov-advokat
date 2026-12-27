(function () {
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  // 1. Mobile drawer menu
  var btn = document.querySelector(".nav-toggle");
  var menu = document.getElementById("menu");
  if (btn && menu) {
    btn.addEventListener("click", function () {
      var open = menu.classList.toggle("open");
      var siteHdr = document.querySelector("header.site");
      if (siteHdr) siteHdr.classList.toggle("menu-open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    menu.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () {
        menu.classList.remove("open");
        var siteHdr2 = document.querySelector("header.site");
        if (siteHdr2) siteHdr2.classList.remove("menu-open");
        btn.setAttribute("aria-expanded", "false");
      });
    });
  }

  // 2. Reading progress hairline + header scroll state
  var prog = document.getElementById("read-progress");
  var hdr = document.querySelector("header.site");
  var scrollTick = false;
  function onScrollFrame() {
    var y = window.scrollY || window.pageYOffset || 0;
    if (hdr) hdr.classList.toggle("is-scrolled", y > 24);
    if (prog) {
      var docH = document.documentElement.scrollHeight - window.innerHeight;
      var p = docH > 0 ? Math.min(1, Math.max(0, y / docH)) : 0;
      prog.style.setProperty("--read-p", p.toFixed(4));
    }
    scrollTick = false;
  }
  window.addEventListener("scroll", function () {
    if (!scrollTick) {
      scrollTick = true;
      requestAnimationFrame(onScrollFrame);
    }
  }, { passive: true });
  onScrollFrame();

  // 3. Interactive Emergency Switcher Tabs (#chto-delat)
  var sitSection = document.getElementById("chto-delat");
  if (sitSection) {
    var tabs = sitSection.querySelectorAll("[data-sit-tab]");
    var grid = sitSection.querySelector(".sit-grid");
    var cards = sitSection.querySelectorAll(".sit");
    if (tabs.length && grid && cards.length) {
      var dontTips = {
        "sit-zaderzhanie": "Не давайте показаний без адвоката и не подписывайте пустые или непрочитанные листы.",
        "sit-obysk": "Не препятствуйте физически, но не подписывайте протокол без сверки списка изъятого.",
        "sit-dopros": "Не отвечайте «по памяти» на неясные вопросы — вы вправе воспользоваться ст. 51 Конституции РФ.",
        "sit-sud": "Не откладывайте ознакомление с томами дела и ходатайства на последнее заседание.",
        "sit-grazhdanskij": "Не пропускайте процессуальные сроки подачи возражений или встречного иска.",
        "sit-interpol": "Не пересекайте границы и не отправляйте запросы наугад до правовой проверки статуса."
      };
      cards.forEach(function (card) {
        if (card.querySelector(".sit-col-left")) return;
        var tag = card.querySelector(".sit-tag");
        var h3 = card.querySelector("h3");
        var left = document.createElement("div");
        left.className = "sit-col-left";
        var right = document.createElement("div");
        right.className = "sit-col-right";
        var children = Array.prototype.slice.call(card.children);
        var inRight = false;
        children.forEach(function (ch) {
          if (ch === tag || ch === h3) return;
          if (ch.tagName === "H4" && /Что делаю я/i.test(ch.textContent || "")) inRight = true;
          if (inRight) right.appendChild(ch);
          else left.appendChild(ch);
        });
        if (dontTips[card.id]) {
          var dont = document.createElement("p");
          dont.className = "sit-dont";
          dont.innerHTML = "<strong>Не делайте:</strong> " + dontTips[card.id];
          left.appendChild(dont);
        }
        card.appendChild(left);
        card.appendChild(right);
      });

      function activateTab(targetId) {
        tabs.forEach(function (t) {
          t.setAttribute("aria-selected", t.getAttribute("data-sit-tab") === targetId ? "true" : "false");
        });
        if (targetId === "all") {
          grid.classList.remove("is-tabbed");
          cards.forEach(function (c) { c.classList.remove("is-active"); });
        } else {
          grid.classList.add("is-tabbed");
          cards.forEach(function (c) {
            c.classList.toggle("is-active", c.id === targetId);
          });
        }
      }
      tabs.forEach(function (t) {
        t.addEventListener("click", function () {
          activateTab(t.getAttribute("data-sit-tab"));
        });
      });
      activateTab("sit-zaderzhanie");
    }
  }

  // 4. Legacy lead-form fallback
  var form = document.getElementById("lead-form");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var status = document.getElementById("form-status");
      var name = (document.getElementById("f-name").value || "").trim();
      var phone = (document.getElementById("f-phone").value || "").trim();
      var question = (document.getElementById("f-message").value || "").trim();
      var agree = document.getElementById("f-agree").checked;
      status.className = "form-status";
      if (!name || !phone) {
        status.classList.add("err");
        status.textContent = "Укажите имя и телефон.";
        return;
      }
      if (!agree) {
        status.classList.add("err");
        status.textContent = "Чтобы отправить заявку, нужно согласие на обработку персональных данных.";
        return;
      }
      var text = "Заявка с сайта tumanov-advokat.ru: Имя " + name + ". Телефон " + phone + ".";
      if (question) text += " Вопрос: " + question;
      var url = "https://wa.me/79933214885?text=" + encodeURIComponent(text);
      status.classList.add("ok");
      status.textContent = "Сейчас откроется WhatsApp с готовым текстом на номер 8 993 321-48-85. Нажмите «Отправить», чтобы сообщение ушло адвокату.";
      window.open(url, "_blank", "noopener");
    });
  }

  // 5. Animated hero metric counters
  if (!reduced) {
    var counters = document.querySelectorAll(".hero-metrics-list b[data-count]");
    if (counters.length) {
      var startTs = null;
      var dur = 850;
      function stepCounters(ts) {
        if (!startTs) startTs = ts;
        var t = Math.min(1, (ts - startTs) / dur);
        var ease = 1 - Math.pow(1 - t, 3);
        counters.forEach(function (el) {
          var target = parseInt(el.getAttribute("data-count") || "0", 10);
          var suffix = el.getAttribute("data-suffix") || "";
          var val = Math.max(1, Math.round(target * ease));
          el.textContent = (t >= 1 ? target : val) + suffix;
        });
        if (t < 1) requestAnimationFrame(stepCounters);
      }
      requestAnimationFrame(stepCounters);
    }
  }

  // 6. Smooth scroll-reveal (IntersectionObserver + immediate in-viewport check + fast fallback)
  if (document.documentElement.classList.contains("js-motion") && !reduced) {
    var revealSel = "main > section:not(.hero-editorial):not(.adv) .section-head, .card, .case, .quote, .flow-steps li, .certs a, .faq, .facts div, .adv-list li, .ep-stage";
    var reveals = document.querySelectorAll(revealSel);
    reveals.forEach(function (el) {
      var rect = el.getBoundingClientRect();
      el.classList.add("reveal");
      if (rect.top < window.innerHeight * 0.96) {
        el.classList.add("is-visible");
      }
    });
    [".grid-2 .card", ".grid-3 .card", ".cases .case", ".reviews .quote", ".flow-steps li", ".certs a", ".adv-list li"].forEach(function (sel) {
      document.querySelectorAll(sel).forEach(function (el, i) {
        el.style.transitionDelay = Math.min(i * 0.065, 0.35) + "s";
      });
    });

    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      }, { threshold: 0.08, rootMargin: "0px 0px -4% 0px" });
      reveals.forEach(function (el) {
        if (!el.classList.contains("is-visible")) io.observe(el);
      });
    } else {
      reveals.forEach(function (el) { el.classList.add("is-visible"); });
    }
    setTimeout(function () {
      document.documentElement.classList.add("motion-fallback");
      reveals.forEach(function (el) { el.classList.add("is-visible"); });
    }, 1200);

    // 7. Subtle desktop-only parallax on Hero & МИХАИЛ ТУМАНОВ portrait section
    if (finePointer && window.matchMedia("(min-width: 981px)").matches) {
      var heroImg = document.querySelector(".hero-bg-photo img");
      var epStage = document.querySelector(".ep-stage");
      var epTitle = document.querySelector(".ep-title");
      var epImg = document.querySelector(".ep-figure img");
      var pTick = false;
      function updateParallax() {
        var y = window.scrollY || 0;
        if (heroImg && y < 900) {
          heroImg.style.transform = "translate3d(0," + Math.min(y * 0.08, 42).toFixed(1) + "px,0) scale(1.02)";
        }
        if (epStage && epTitle && epImg) {
          var r = epStage.getBoundingClientRect();
          if (r.bottom > 0 && r.top < window.innerHeight) {
            var progEp = (window.innerHeight * 0.5 - (r.top + r.height * 0.5)) / window.innerHeight;
            var clamped = Math.max(-1, Math.min(1, progEp));
            epTitle.style.transform = "translate3d(-50%," + (clamped * 16).toFixed(1) + "px,0)";
            epImg.style.transform = "translate3d(0," + (-clamped * 10).toFixed(1) + "px,0)";
          }
        }
        pTick = false;
      }
      window.addEventListener("scroll", function () {
        if (!pTick) {
          pTick = true;
          requestAnimationFrame(updateParallax);
        }
      }, { passive: true });
    }
  }
})();

/* v5: лайтбокс для сертификата */
(function () {
  var links = document.querySelectorAll("a[data-lightbox]");
  if (!links.length || typeof HTMLDialogElement !== "function") return;
  var dlg = document.createElement("dialog");
  dlg.className = "lightbox";
  dlg.innerHTML = '<button type="button" aria-label="Закрыть">×</button><img alt="">';
  document.body.appendChild(dlg);
  var img = dlg.querySelector("img");
  dlg.querySelector("button").addEventListener("click", function () { dlg.close(); });
  dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
  links.forEach(function (a) {
    a.addEventListener("click", function (e) {
      e.preventDefault();
      var inner = a.querySelector("img");
      img.src = a.getAttribute("href");
      img.alt = inner ? inner.alt : "";
      dlg.showModal();
    });
  });
})();

/* Квиз «Заявка»: 5 вопросов → «адвокат перезвонит».
   Без сервера: формирует текст заявки и предлагает отправить его в Telegram/WhatsApp (как и прежняя форма сайта).
   С сервером: если до загрузки скрипта задан window.TUMANOV_LEAD_ENDPOINT (функция чат-бэкенда, action "lead"),
   заявка уходит POST-ом, мессенджер вручную не нужен. */
(function () {
  var form = document.getElementById("quiz");
  if (!form) return;
  var PHONE = "8 993 321-48-85", TG = "https://t.me/+79933214885", WA = "https://wa.me/79933214885";
  var L = {
    situation: { zaderzhanie: "Задержали меня или близкого", dopros: "Вызвали на допрос", obysk: "Обыск", sud: "Уголовное дело уже в суде", grazhdanskij: "Гражданский спор, иск", interpol: "Интерпол, розыск, экстрадиция", other: "Другое" },
    stage: { start: "Только началось", investigation: "Идёт следствие или проверка", court: "Дело в суде", appeal: "Есть решение, нужно обжаловать", unknown: "Пока не знаю" },
    city: { krd: "Краснодар", kraj: "Краснодарский край", crimea: "Крым", msk: "Москва", rf: "Другой регион РФ" },
    urgency: { urgent: "Прямо сейчас", soon: "В ближайшие дни", info: "Пока узнаю информацию" },
    contact: { call: "Звонок", telegram: "Telegram", whatsapp: "WhatsApp" }
  };
  var TOPIC = { zaderzhanie: "criminal", dopros: "criminal", obysk: "criminal", sud: "criminal", grazhdanskij: "civil", interpol: "interpol", other: "other" };
  var CITY_BACK = { krd: "krd", kraj: "kraj", crimea: "rf", msk: "msk", rf: "rf" }; // у бэкенда пока нет «Крым» — уходит в message

  document.documentElement.classList.add("quiz-js");
  var steps = [].slice.call(form.querySelectorAll(".q"));
  var label = document.getElementById("quiz-label"), bar = document.getElementById("quiz-bar");
  var back = document.getElementById("quiz-back"), status = document.getElementById("quiz-status");
  var result = document.getElementById("quiz-result"), urgentBox = document.getElementById("q-urgent");
  var started = Date.now(), cur = 0;

  function val(name) { var r = form.querySelector('input[name="' + name + '"]:checked'); return r ? r.value : ""; }
  function show(i) {
    cur = i;
    steps.forEach(function (s, k) { s.hidden = k !== i; });
    label.textContent = "Вопрос " + (i + 1) + " из " + steps.length;
    bar.style.width = ((i + 1) / steps.length * 100) + "%";
    back.hidden = i === 0;
    if (i === steps.length - 1 && urgentBox) urgentBox.hidden = val("urgency") !== "urgent";
    status.textContent = ""; status.className = "form-status";
  }
  steps.slice(0, 4).forEach(function (s, k) {
    s.addEventListener("change", function () { setTimeout(function () { if (cur === k) show(k + 1); }, 180); });
  });
  back.addEventListener("click", function () { if (cur > 0) show(cur - 1); });
  show(0);

  function buildText(d) {
    return "Заявка с сайта tumanov-advokat.ru. Ситуация: " + L.situation[d.situation] + ". Стадия: " + L.stage[d.stage] +
      ". Где: " + L.city[d.city] + ". Срочность: " + L.urgency[d.urgency] + ". Имя: " + d.name + ". Телефон: " + d.phone +
      ". Удобная связь: " + L.contact[d.contact] + ".";
  }
  function fail(msg) { status.className = "form-status err"; status.textContent = msg; }
  function goal(g) { try { if (window.ym) window.ym(114478134, "reachGoal", g); } catch (e) {} }

  function showResult(d, sent) {
    var text = buildText(d);
    steps.forEach(function (s) { s.hidden = true; });
    form.querySelector(".quiz-progress").hidden = true; back.hidden = true; status.textContent = "";
    var title = document.getElementById("quiz-result-title"), p = document.getElementById("quiz-result-text");
    var copy = document.getElementById("quiz-copy"), tg = document.getElementById("quiz-tg"), wa = document.getElementById("quiz-wa");
    copy.value = text;
    if (sent) {
      title.textContent = "Заявка отправлена. Адвокат перезвонит";
      p.textContent = "Перезвоню по номеру " + d.phone + ". Если ситуация срочная — позвоните сами: " + PHONE + ", круглосуточно.";
      tg.hidden = wa.hidden = true; copy.closest("label").hidden = true;
    } else {
      title.textContent = "Заявка готова — осталось отправить";
      p.textContent = "Чтобы заявка дошла до адвоката, отправьте её сообщением в любой мессенджер — после этого адвокат перезвонит по номеру " + d.phone + ". Срочно — звоните: " + PHONE + ", круглосуточно.";
      wa.href = WA + "?text=" + encodeURIComponent(text);
      tg.addEventListener("click", function () { try { navigator.clipboard && navigator.clipboard.writeText(text); } catch (e) {} });
    }
    result.hidden = false; result.focus();
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var d = { situation: val("situation"), stage: val("stage"), city: val("city"), urgency: val("urgency"), contact: val("contact") || "call",
      name: document.getElementById("q-name").value.trim(), phone: document.getElementById("q-phone").value.trim() };
    var missing = ["situation", "stage", "city", "urgency"].filter(function (k) { return !d[k]; })[0];
    if (missing) { show(["situation", "stage", "city", "urgency"].indexOf(missing)); return fail("Ответьте на этот вопрос, чтобы продолжить."); }
    if (!d.name || d.phone.replace(/\D/g, "").length < 10) return fail("Укажите имя и телефон (не меньше 10 цифр).");
    if (!document.getElementById("q-agree").checked) return fail("Нужно согласие на обработку персональных данных.");
    if (document.getElementById("q-website").value) return; // ловушка для ботов
    goal("quiz_submit");
    var endpoint = window.TUMANOV_LEAD_ENDPOINT;
    if (!endpoint) return showResult(d, false);
    var payload = { action: "lead", id: String(Date.now()) + Math.random().toString(16).slice(2), topic: TOPIC[d.situation], urgency: d.urgency,
      city: CITY_BACK[d.city], name: d.name, phone: d.phone, contact: d.contact, consent: true, website: "", elapsed: Date.now() - started,
      ts: new Date().toISOString(), message: ("Ситуация: " + L.situation[d.situation] + "; стадия: " + L.stage[d.stage] + "; где: " + L.city[d.city]).slice(0, 300) };
    var btn = form.querySelector(".btn-submit"); btn.disabled = true; btn.textContent = "Отправляю…";
    fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
      .then(function (r) { if (!r.ok) throw new Error("http " + r.status); showResult(d, true); })
      .catch(function () { btn.disabled = false; btn.textContent = "Передать заявку адвокату"; showResult(d, false); });
  });
})();
