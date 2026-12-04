(function () {
  var btn = document.querySelector(".nav-toggle");
  var menu = document.getElementById("menu");
  if (btn && menu) {
    btn.addEventListener("click", function () {
      var open = menu.classList.toggle("open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    menu.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () {
        menu.classList.remove("open");
        btn.setAttribute("aria-expanded", "false");
      });
    });
  }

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

  if (!document.documentElement.classList.contains("js-motion")) return;

  var revealSel = "main > section:not(.hero), .band, .card, .case, .quote, .step, .certs a, .faq, .facts div";
  var reveals = document.querySelectorAll(revealSel);
  reveals.forEach(function (el) { el.classList.add("reveal"); });
  [".grid-2 .card", ".grid-3 .card", ".cases .case", ".reviews .quote", ".steps .step", ".certs a"].forEach(function (sel) {
    document.querySelectorAll(sel).forEach(function (el, i) {
      el.style.transitionDelay = (i * 0.09) + "s";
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
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("is-visible"); });
  }
  setTimeout(function () {
    document.documentElement.classList.add("motion-fallback");
    reveals.forEach(function (el) { el.classList.add("is-visible"); });
  }, 4000);

  var photo = document.querySelector(".hero-photo img");
  if (photo && window.matchMedia("(min-width: 981px)").matches) {
    var ticking = false;
    window.addEventListener("scroll", function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        var y = window.scrollY;
        photo.style.translate = "0 " + Math.min(Math.max(y * 0.1, 0), 56) + "px";
        ticking = false;
      });
    }, { passive: true });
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
