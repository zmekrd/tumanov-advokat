/*!
 * Виртуальный помощник сайта адвоката Туманова М. Ф. (tumanov-advokat.ru).
 * Без зависимостей и без сервера: отвечает по faq.json (поиск по ключевым словам), собирает заявку и
 * передаёт её через мессенджер / телефон. Помощник — не юрист: не консультирует и не обещает результат (КПЭА, ФПА).
 *
 * Подключение (перед </body>):
 *   <script src="/assistant/chat-widget.js?v=20261205" defer data-policy="/policy.html" data-metrika="114478134"></script>
 *
 * Режим «с сервером» (позже): до загрузки скрипта задать
 *   window.TUMANOV_LEAD_ENDPOINT = "https://<функция Yandex Cloud>";   // то же, что использует квиз «Заявка»
 *   (необязательно отдельно window.TUMANOV_CHAT_ENDPOINT; иначе берётся адрес заявок)
 * Тогда: вопросы идут POST {action:"chat",q,history} (null → ответ из faq.json), заявки — POST {action:"lead",…}.
 * Если сервер недоступен, помощник работает как без сервера.
 */
(function () {
  "use strict";
  if (window.__tmChatLoaded) return;
  window.__tmChatLoaded = true;

  var script = document.currentScript || document.querySelector('script[src*="chat-widget"]');
  var attr = function (n, d) { return (script && script.getAttribute(n)) || d; };
  var API = String(window.TUMANOV_CHAT_ENDPOINT || window.TUMANOV_LEAD_ENDPOINT || attr("data-api", "")).replace(/\/$/, "");
  var POLICY = attr("data-policy", "/policy.html");
  var METRIKA = attr("data-metrika", "");
  var FAQ_URL = attr("data-faq", "") || new URL("faq.json", script && script.src ? script.src : location.href).href;
  var PHONE = "8 993 321-48-85", PHONE_TEL = "+79933214885", WA = "79933214885", TG = "https://t.me/+79933214885", MAIL = "tumanovzao@mail.ru";
  var MAPS = "https://yandex.ru/maps/org/advokat_tumanov_m_f_/73334328233/", GIS = "https://2gis.ru/krasnodar/firm/70000001097403559";
  var TIMEOUT_MS = 12000;

  var TOPICS = [["criminal", "Уголовное дело"], ["civil", "Гражданский спор"], ["business", "Сопровождение бизнеса (ООО, ИП)"],
    ["interpol", "Интерпол, экстрадиция"], ["military", "Военнослужащие, СВО"], ["other", "Другой вопрос"]];
  var CITY = [["krd", "Краснодар"], ["kraj", "Краснодарский край"], ["crimea", "Крым"], ["msk", "Москва"], ["rf", "Другой регион РФ"]];
  var TOPIC_OF = { urgent: "criminal", criminal: "criminal", price_criminal: "criminal", civil: "civil", price_civil: "civil", docs: "civil",
    business: "business", price_business: "business", interpol: "interpol", price_interpol: "interpol", military: "military" };
  var MENU = [["Меня задержали, допрос, обыск", "urgent"], ["Сколько стоит", "price"], ["Выезд и сроки", "exit_1h"], ["Оплата, рассрочка", "payment"],
    ["Где принимает", "address"], ["Оставить заявку", "__lead"], ["Другие вопросы", "__more"]];
  var MORE = [["Режим работы", "hours"], ["Край и Крым", "region_kraj"], ["Москва и вся Россия", "moscow_rf"], ["Онлайн-консультация", "online"],
    ["Интерпол", "interpol"], ["Военнослужащие, СВО", "military"], ["Адвокатская тайна", "secret"], ["Контакты", "contacts"], ["← Главное меню", "__menu"]];

  var state = { opened: false, faq: null, t0: Date.now(), history: [], last: null, busy: false };

  // ---------- вспомогательное ----------
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function goal(g) { try { if (METRIKA && window.ym) window.ym(Number(METRIKA), "reachGoal", g); } catch (e) {} }
  function uid() { return String(Date.now()) + Math.random().toString(16).slice(2); }
  function norm(s) { return " " + String(s).toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9\/]+/g, " ").trim() + " "; }
  function lab(list, k) { for (var i = 0; i < list.length; i++) if (list[i][0] === k) return list[i][1]; return k; }
  function mobile() { return window.matchMedia("(max-width: 520px)").matches; }
  var HIDE = " ym-hide-content ym-disable-keys";

  // ---------- стили (всё с префиксом #tm-root, чтобы стили сайта не влияли) ----------
  var css = [
    "#tm-root{all:initial;font-family:Inter,system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;font-size:16px;line-height:1.45;color:#f2ede4;--tm-b:16px}",
    "#tm-root *,#tm-root *::before,#tm-root *::after{box-sizing:border-box;font-family:inherit}",
    "#tm-root button,#tm-root a{cursor:pointer;touch-action:manipulation}",
    "#tm-root [hidden]{display:none!important}",
    "#tm-launch{position:fixed;right:max(12px,env(safe-area-inset-right));bottom:calc(var(--tm-b) + env(safe-area-inset-bottom,0px));z-index:9990;display:inline-flex;align-items:center;gap:9px;min-height:48px;padding:0 18px;border:1px solid rgba(242,237,228,.35);border-radius:999px;background:#f2ede4;color:#0b0b0d;font-size:14.5px;font-weight:600;box-shadow:0 10px 28px rgba(0,0,0,.55);transition:transform .16s ease,background-color .16s ease}",
    "#tm-launch:hover{background:#ffffff;transform:translateY(-1px)}",
    "#tm-launch svg{width:20px;height:20px;flex:none;fill:none;stroke:#0b0b0d;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}",
    "#tm-launch:focus-visible,#tm-root button:focus-visible,#tm-root a:focus-visible,#tm-root input:focus-visible,#tm-root select:focus-visible,#tm-root textarea:focus-visible{outline:2px solid #f2ede4;outline-offset:2px}",
    "#tm-dlg{position:fixed;right:max(12px,env(safe-area-inset-right));bottom:calc(var(--tm-b) + env(safe-area-inset-bottom,0px));z-index:9995;width:min(390px,calc(100vw - 24px));height:min(600px,calc(100dvh - var(--tm-b) - 24px));display:none;flex-direction:column;background:#111114;color:#f2ede4;border:1px solid rgba(255,255,255,.16);border-radius:14px;box-shadow:0 22px 60px rgba(0,0,0,.75);overflow:hidden}",
    "#tm-dlg.tm-open{display:flex}",
    "#tm-dlg .tm-head{flex:none;display:flex;align-items:center;gap:8px;padding:10px 8px 10px 16px;background:#0b0b0d;color:#f2ede4;border-bottom:1px solid rgba(255,255,255,.12)}",
    "#tm-dlg .tm-ttl{margin-right:auto;min-width:0}",
    "#tm-dlg .tm-ttl strong{display:block;font-size:15.5px;color:#ffffff;font-weight:600}",
    "#tm-dlg .tm-ttl span{display:block;font-size:12px;color:#b8b5ae}",
    "#tm-dlg .tm-hb{min-width:44px;min-height:44px;border:0;background:transparent;color:#b8b5ae;font-size:13px;border-radius:8px;padding:0 10px}",
    "#tm-dlg .tm-hb:hover{color:#ffffff;background:rgba(255,255,255,.08)}",
    "#tm-dlg .tm-hb.tm-x{font-size:24px;line-height:1}",
    "#tm-dlg a.tm-urgent{flex:none;display:flex;align-items:center;justify-content:center;gap:6px;min-height:44px;background:#f2ede4;color:#0b0b0d;text-decoration:none;font-size:13.5px;font-weight:600;padding:6px 12px}",
    "#tm-dlg a.tm-urgent:hover{background:#ffffff}",
    "#tm-dlg .tm-msgs{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:10px;background:#0e0e11}",
    "#tm-dlg .tm-m{max-width:90%;padding:10px 13px;border-radius:12px;font-size:14.5px;line-height:1.48;white-space:pre-wrap;word-break:break-word}",
    "#tm-dlg .tm-b{align-self:flex-start;background:#17171b;color:#e8e4dc;border:1px solid rgba(255,255,255,.12);border-bottom-left-radius:4px}",
    "#tm-dlg .tm-u{align-self:flex-end;background:#f2ede4;color:#0b0b0d;font-weight:500;border-bottom-right-radius:4px}",
    "#tm-dlg .tm-chips{display:flex;flex-wrap:wrap;gap:7px;margin-top:2px}",
    "#tm-dlg .tm-chips button{min-height:42px;padding:7px 13px;border-radius:21px;border:1px solid rgba(255,255,255,.20);background:#17171b;color:#f2ede4;font-size:13.5px;text-align:left}",
    "#tm-dlg .tm-chips button:hover{background:#23232a;border-color:#f2ede4}",
    "#tm-dlg .tm-chips button.tm-pri{background:#f2ede4;border-color:#f2ede4;color:#0b0b0d;font-weight:600}",
    "#tm-dlg .tm-acts{display:flex;flex-direction:column;gap:7px;margin-top:4px}",
    "#tm-dlg a.tm-act{display:flex;align-items:center;justify-content:center;min-height:46px;padding:8px 14px;border-radius:8px;border:1px solid rgba(255,255,255,.22);background:#17171b;color:#f2ede4;text-decoration:none;font-size:14px;font-weight:600}",
    "#tm-dlg a.tm-act:hover{border-color:#f2ede4;background:#222229}",
    "#tm-dlg a.tm-act.tm-call{background:#f2ede4;border-color:#f2ede4;color:#0b0b0d}",
    "#tm-dlg a.tm-act.tm-wa{background:#1b4d34;border-color:#266947;color:#f2ede4}",
    "#tm-dlg a.tm-act.tm-light{background:transparent;color:#f2ede4;border-color:rgba(255,255,255,.24)}",
    "#tm-dlg .tm-card{align-self:stretch;background:#17171b;border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:9px}",
    "#tm-dlg .tm-card h2{margin:0;font-size:15.5px;font-weight:600;color:#ffffff}",
    "#tm-dlg .tm-card label{display:flex;flex-direction:column;gap:4px;font-size:13px;font-weight:500;color:#b8b5ae}",
    "#tm-dlg .tm-card input[type=text],#tm-dlg .tm-card input[type=tel],#tm-dlg .tm-card select,#tm-dlg .tm-card textarea{width:100%;min-height:44px;padding:8px 10px;border:1px solid rgba(255,255,255,.22);border-radius:6px;font-size:15px;background:#111114;color:#ffffff}",
    "#tm-dlg .tm-card textarea{min-height:74px;resize:vertical}",
    "#tm-dlg .tm-card .tm-hint{font-size:12px;color:#8b8881;font-weight:400}",
    "#tm-dlg .tm-card label.tm-chk{flex-direction:row;align-items:flex-start;gap:9px;font-weight:400;font-size:12.5px;color:#b8b5ae}",
    "#tm-dlg .tm-card label.tm-chk input{width:18px;height:18px;margin-top:2px;flex:none;accent-color:#f2ede4}",
    "#tm-dlg .tm-card label.tm-chk a{color:#f2ede4;text-decoration:underline}",
    "#tm-dlg .tm-card button.tm-send{min-height:46px;border:0;border-radius:8px;background:#f2ede4;color:#0b0b0d;font-size:15px;font-weight:600}",
    "#tm-dlg .tm-card button.tm-send:hover{background:#ffffff}",
    "#tm-dlg .tm-card button.tm-link{min-height:42px;border:0;background:transparent;color:#b8b5ae;text-decoration:underline;font-size:13.5px}",
    "#tm-dlg .tm-err{color:#f28b82;font-size:13px;font-weight:600;min-height:0}",
    "#tm-dlg .tm-copy{display:flex;flex-direction:column;gap:6px}",
    "#tm-dlg .tm-copy textarea{min-height:92px;font-size:13px!important;background:#111114!important;color:#e8e4dc!important}",
    "#tm-dlg .tm-note{font-size:12px;color:#b8b5ae}",
    "#tm-dlg .tm-note a{color:#f2ede4;text-decoration:underline}",
    "#tm-dlg form.tm-in{flex:none;display:flex;gap:8px;padding:9px 10px;border-top:1px solid rgba(255,255,255,.12);background:#0b0b0d}",
    "#tm-dlg form.tm-in input{flex:1;min-width:0;min-height:44px;padding:0 13px;border:1px solid rgba(255,255,255,.22);border-radius:22px;font-size:15px;background:#17171b;color:#ffffff}",
    "#tm-dlg form.tm-in button{flex:none;min-width:44px;min-height:44px;padding:0 14px;border:0;border-radius:22px;background:#f2ede4;color:#0b0b0d;font-weight:600;font-size:14px}",
    "#tm-dlg .tm-foot{flex:none;padding:4px 12px calc(8px + env(safe-area-inset-bottom,0px));font-size:11px;color:#8b8881;background:#09090b;text-align:center}",
    "#tm-dlg .tm-foot a{color:#b8b5ae;text-decoration:underline}",
    "@media (max-width:520px){#tm-dlg{left:0;right:0;top:var(--tm-vt,0px);bottom:auto;width:100%;max-width:none;height:var(--tm-vh,100dvh);border-radius:0;border:0}}",
    "@media (prefers-reduced-motion:reduce){#tm-root *{transition:none!important;animation:none!important}}"
  ].join("");

  // ---------- каркас ----------
  var root = el("div"); root.id = "tm-root"; root.className = "ym-hide-content ym-disable-keys";
  var style = el("style"); style.textContent = css; root.appendChild(style);

  var launch = el("button"); launch.type = "button"; launch.id = "tm-launch";
  launch.setAttribute("aria-haspopup", "dialog"); launch.setAttribute("aria-expanded", "false");
  launch.setAttribute("aria-label", "Открыть виртуального помощника — задать вопрос");
  launch.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.5-4.7A8 8 0 1 1 21 12z"/></svg>';
  var launchTxt = el("span", "", "Задать вопрос"); launch.appendChild(launchTxt);

  var dlg = el("div"); dlg.id = "tm-dlg"; dlg.setAttribute("role", "dialog"); dlg.setAttribute("aria-label", "Виртуальный помощник адвоката"); dlg.setAttribute("aria-modal", "false");
  var head = el("div", "tm-head");
  var ttl = el("div", "tm-ttl"); ttl.appendChild(el("strong", "", "Виртуальный помощник")); ttl.appendChild(el("span", "", "Адвокат Туманов М. Ф. · не юрист, не консультирует"));
  var again = el("button", "tm-hb", "Заново"); again.type = "button"; again.setAttribute("aria-label", "Начать диалог заново");
  var close = el("button", "tm-hb tm-x", "×"); close.type = "button"; close.setAttribute("aria-label", "Закрыть помощника");
  head.appendChild(ttl); head.appendChild(again); head.appendChild(close);
  var urgent = el("a", "tm-urgent", "Срочно? Позвонить 24/7: " + PHONE); urgent.href = "tel:" + PHONE_TEL;
  var msgs = el("div", "tm-msgs"); msgs.setAttribute("role", "log"); msgs.setAttribute("aria-live", "polite"); msgs.setAttribute("aria-relevant", "additions");
  var form = el("form", "tm-in"); form.setAttribute("autocomplete", "off");
  var inp = el("input", HIDE.trim()); inp.type = "text"; inp.maxLength = 300; inp.placeholder = "Напишите вопрос…";
  inp.setAttribute("aria-label", "Ваш вопрос помощнику"); inp.setAttribute("enterkeyhint", "send"); inp.name = "tm-q";
  inp.className = "ym-hide-content ym-disable-keys";
  var send = el("button", "", "Отправить"); send.type = "submit";
  form.appendChild(inp); form.appendChild(send);
  var foot = el("div", "tm-foot"); foot.appendChild(document.createTextNode("Помощник не даёт юридических консультаций и не обещает результата. Не пишите фамилии и подробности дела. "));
  var pol = el("a", "", "Политика обработки данных"); pol.href = POLICY; pol.target = "_blank"; pol.rel = "noopener"; foot.appendChild(pol);
  dlg.appendChild(head); dlg.appendChild(urgent); dlg.appendChild(msgs); dlg.appendChild(form); dlg.appendChild(foot);
  root.appendChild(launch); root.appendChild(dlg);

  // ---------- положение: над нижней панелью сайта (.mobile-cta) ----------
  function place() {
    var bar = document.querySelector(".mobile-cta"), b = 16;
    try {
      if (bar && getComputedStyle(bar).display !== "none") b = Math.ceil(bar.getBoundingClientRect().height) + 12;
    } catch (e) {}
    root.style.setProperty("--tm-b", b + "px");
  }
  function vv() {
    var v = window.visualViewport;
    if (v && mobile() && state.opened) { root.style.setProperty("--tm-vh", v.height + "px"); root.style.setProperty("--tm-vt", v.offsetTop + "px"); }
    else { root.style.removeProperty("--tm-vh"); root.style.removeProperty("--tm-vt"); }
  }

  // ---------- сообщения ----------
  function scroll() { msgs.scrollTop = msgs.scrollHeight; }
  function bot(text) { var m = el("div", "tm-b", text); msgs.appendChild(m); scroll(); return m; }
  function me(text) { var m = el("div", "tm-u" + HIDE, text); msgs.appendChild(m); scroll(); return m; }
  function clearOpts() { var o = msgs.querySelectorAll(".tm-chips,.tm-acts"); for (var i = 0; i < o.length; i++) o[i].parentNode.removeChild(o[i]); }
  function chips(list, extraCls) {
    clearOpts();
    var w = el("div", "tm-chips");
    list.forEach(function (c) {
      var b = el("button", c[2] || "", c[0]); b.type = "button";
      b.addEventListener("click", function () { choose(c[1], c[0]); });
      w.appendChild(b);
    });
    msgs.appendChild(w); scroll(); return w;
  }
  function act(box, text, href, cls, g) {
    var a = el("a", "tm-act " + (cls || ""), text); a.href = href;
    if (/^https?:/.test(href)) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
    if (g) a.addEventListener("click", function () { goal(g); });
    box.appendChild(a); return a;
  }
  function acts() { clearOpts(); var w = el("div", "tm-acts"); msgs.appendChild(w); return w; }

  function greet() {
    bot("Здравствуйте! Я виртуальный помощник адвоката Туманова М. Ф. Я не юрист: юридических консультаций не даю и результат не обещаю. Отвечу по информации с сайта и помогу оставить заявку.");
    bot("Если вас задержали, вызвали на допрос или идёт обыск — не пишите, а звоните: " + PHONE + ", круглосуточно.");
    chips(MENU.map(function (m) { return [m[0], m[1], m[1] === "__lead" ? "tm-pri" : ""]; }));
  }
  function menu() { chips(MENU.map(function (m) { return [m[0], m[1], m[1] === "__lead" ? "tm-pri" : ""]; })); }

  // ---------- база ответов ----------
  function loadFaq() {
    if (state.faq) return Promise.resolve(state.faq);
    return fetch(FAQ_URL).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { state.faq = j; return j; })
      .catch(function () { state.faq = { items: [], phone: PHONE, fallback: "Не нашёл ответа — на такой вопрос лучше ответит адвокат. Оставьте заявку или позвоните: " + PHONE + "." }; return state.faq; });
  }
  function hit(q, k) {
    k = norm(k).trim();
    if (!k) return false;
    return k.length <= 3 ? q.indexOf(" " + k + " ") >= 0 : q.indexOf(" " + k) >= 0;
  }
  function scoreItem(it, q) {
    var s = 0, i, j;
    if (it.all) {
      for (i = 0; i < it.all.length; i++) {
        var ok = false;
        for (j = 0; j < it.all[i].length && !ok; j++) ok = hit(q, it.all[i][j]);
        if (!ok) return 0;
      }
      return 10 + it.all.length;
    }
    for (i = 0; i < (it.keys || []).length; i++) if (hit(q, it.keys[i])) s += norm(it.keys[i]).trim().length >= 5 ? 2 : 1;
    if (s && it.strong) s += 5;
    return s;
  }
  function find(text, faq) {
    var q = norm(text), best = null, bs = 0;
    (faq.items || []).forEach(function (it) { var s = scoreItem(it, q); if (s > bs) { bs = s; best = it; } });
    return best;
  }
  function byId(id, faq) { var r = null; (faq.items || []).forEach(function (it) { if (it.id === id) r = it; }); return r; }

  function showAnswer(it, text) {
    bot(text);
    state.last = it ? it.id : null;
    var cta = it && it.cta;
    var chipsList = [];
    if (cta === "call" || (it && it.id === "urgent")) {
      var box = acts(); act(box, "Позвонить: " + PHONE, "tel:" + PHONE_TEL, "tm-call", "chat_click_call");
    } else if (cta === "map") {
      var bx = acts(); act(bx, "Отзывы и маршрут в Яндекс Картах", MAPS, "tm-light"); act(bx, "Карточка в 2ГИС", GIS, "tm-light");
    }
    chipsList.push(["Оставить заявку", "__lead", "tm-pri"]);
    chipsList.push(["Другие вопросы", "__more"]);
    if (!it) chipsList.splice(1, 0, ["Главное меню", "__menu"]);
    var keep = msgs.querySelector(".tm-acts");
    var w = el("div", "tm-chips");
    chipsList.forEach(function (c) { var b = el("button", c[2] || "", c[0]); b.type = "button"; b.addEventListener("click", function () { choose(c[1], c[0]); }); w.appendChild(b); });
    if (!keep) clearOpts(); else { var old = msgs.querySelectorAll(".tm-chips"); for (var i = 0; i < old.length; i++) old[i].parentNode.removeChild(old[i]); }
    msgs.appendChild(w); scroll();
  }

  function post(payload) {
    var ctl = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, TIMEOUT_MS);
    return fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { clearTimeout(t); return r; }, function (e) { clearTimeout(t); throw e; });
  }

  function ask(text, byChip) {
    clearOpts();
    state.history.push({ role: "user", text: text }); state.history = state.history.slice(-6);
    goal("chat_question");
    loadFaq().then(function (faq) {
      var it = byChip ? byId(byChip, faq) : find(text, faq);
      var local = function () {
        var m = it || null;
        showAnswer(m, m ? m.a : (faq.fallback || "Не нашёл ответа. Оставьте заявку или позвоните: " + PHONE + "."));
        state.history.push({ role: "assistant", text: m ? m.a : "" });
      };
      if (!API || byChip) return local();
      state.busy = true; var wait = bot("Думаю…");
      post({ action: "chat", q: text, history: state.history }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
        state.busy = false; wait.parentNode && wait.parentNode.removeChild(wait);
        if (j && j.answer) { showAnswer(it, String(j.answer)); state.history.push({ role: "assistant", text: String(j.answer) }); } else local();
      }).catch(function () { state.busy = false; wait.parentNode && wait.parentNode.removeChild(wait); local(); });
    });
  }

  function choose(id, label) {
    if (id === "__menu") { menu(); return; }
    if (id === "__more") { me(label); bot("Выберите тему:"); chips(MORE); return; }
    if (id === "__lead") { me(label); leadForm(); return; }
    me(label); ask(label, id);
  }
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var q = inp.value.trim(); if (!q || state.busy) return;
    inp.value = ""; me(q); ask(q, null);
  });

  // ---------- заявка ----------
  function field(labelText, control, hint) {
    var l = el("label"); l.appendChild(document.createTextNode(labelText)); l.appendChild(control);
    if (hint) l.appendChild(el("span", "tm-hint", hint)); return l;
  }
  function inputEl(type, name, ac, req) {
    var i = el("input", "ym-hide-content ym-disable-keys"); i.type = type; i.name = name; i.id = "tm-f-" + name;
    if (ac) i.autocomplete = ac; if (req) i.required = true; return i;
  }
  function select(name, list, placeholder) {
    var s = el("select", "ym-hide-content ym-disable-keys"); s.name = name; s.required = true; s.id = "tm-f-" + name;
    if (placeholder) { var o = el("option", "", placeholder); o.value = ""; s.appendChild(o); }
    list.forEach(function (p) { var o = el("option", "", p[1]); o.value = p[0]; s.appendChild(o); }); return s;
  }

  function leadForm() {
    clearOpts();
    var old = msgs.querySelector(".tm-card.tm-lead"); if (old) { old.scrollIntoView(); old.querySelector("input").focus(); return; }
    var started = Date.now();
    bot("Оставьте контакты — адвокат перезвонит. Это не консультация и не соглашение. Подробности дела и фамилии писать не нужно.");
    var f = el("form", "tm-card tm-lead"); f.noValidate = true; f.setAttribute("aria-label", "Заявка адвокату");
    var name = inputEl("text", "name", "name", true), phone = inputEl("tel", "phone", "tel", true);
    phone.setAttribute("inputmode", "tel"); phone.placeholder = "+7 …";
    var topic = select("topic", TOPICS, "Выберите тему"); if (TOPIC_OF[state.last]) topic.value = TOPIC_OF[state.last];
    var city = select("city", CITY, "Выберите место");
    var text = el("textarea", "ym-hide-content ym-disable-keys"); text.name = "message"; text.id = "tm-f-message"; text.maxLength = 300; text.rows = 3;
    var hp = el("div", "tm-hp"); hp.setAttribute("aria-hidden", "true"); var hpi = el("input"); hpi.type = "text"; hpi.name = "website"; hpi.tabIndex = -1; hpi.autocomplete = "off"; hp.appendChild(hpi);
    var urg = el("input"); urg.type = "checkbox"; urg.name = "urgent";
    var urgL = el("label", "tm-chk"); urgL.appendChild(urg); urgL.appendChild(document.createTextNode("Срочно: нужен звонок сегодня"));
    var ag = el("input"); ag.type = "checkbox"; ag.name = "consent"; ag.id = "tm-f-consent"; ag.required = true;
    var agL = el("label", "tm-chk"); agL.appendChild(ag);
    var sp = el("span"); sp.appendChild(document.createTextNode("Даю согласие на обработку указанных персональных данных (имя, телефон, текст заявки) адвокатом Тумановым М. Ф. для обратной связи. С "));
    var pa = el("a", "", "Политикой обработки данных"); pa.href = POLICY; pa.target = "_blank"; pa.rel = "noopener"; sp.appendChild(pa); sp.appendChild(document.createTextNode(" ознакомлен(-а)."));
    agL.appendChild(sp);
    var err = el("div", "tm-err"); err.setAttribute("role", "alert");
    var go = el("button", "tm-send", "Передать заявку"); go.type = "submit";
    var cancel = el("button", "tm-link", "Отмена"); cancel.type = "button";
    f.appendChild(el("h2", "", "Заявка адвокату"));
    f.appendChild(field("Имя", name)); f.appendChild(field("Телефон", phone)); f.appendChild(field("Тема", topic)); f.appendChild(field("Где вы находитесь или где ведётся дело", city));
    f.appendChild(field("Коротко, что случилось (необязательно)", text, "Без фамилий и подробностей дела — их обсудим по телефону."));
    f.appendChild(urgL); f.appendChild(hp); f.appendChild(agL); f.appendChild(err); f.appendChild(go); f.appendChild(cancel);
    msgs.appendChild(f); goal("chat_lead_form");
    f.scrollIntoView({ block: "start" }); name.focus({ preventScroll: true });

    cancel.addEventListener("click", function () { f.parentNode.removeChild(f); bot("Хорошо. Могу ответить на вопросы или принять заявку позже."); menu(); });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var digits = phone.value.replace(/\D/g, "");
      var bad = null, msg = "";
      if (name.value.trim().length < 2) { bad = name; msg = "Укажите имя."; }
      else if (digits.length < 10 || digits.length > 15) { bad = phone; msg = "Укажите телефон: не меньше 10 цифр."; }
      else if (!topic.value) { bad = topic; msg = "Выберите тему."; }
      else if (!city.value) { bad = city; msg = "Выберите, где вы находитесь или где ведётся дело."; }
      else if (!ag.checked) { bad = ag; msg = "Нужно согласие на обработку персональных данных."; }
      if (bad) { err.textContent = msg; bad.focus(); return; }
      err.textContent = "";
      if (hpi.value) return; // ловушка для ботов
      var lead = { action: "lead", id: uid(), topic: topic.value, urgency: urg.checked ? "urgent" : "soon", city: city.value === "crimea" ? "rf" : city.value,
        name: name.value.trim().slice(0, 80), phone: phone.value.trim().slice(0, 30), contact: "call", consent: true, website: "", elapsed: Date.now() - started, ts: new Date().toISOString(),
        message: ((city.value === "crimea" ? "Место: Крым. " : "") + text.value.trim()).slice(0, 300) };
      var plain = leadText(lead, city.value);
      go.disabled = true; go.textContent = "Передаю…";
      var done = function (sent) {
        f.parentNode && f.parentNode.removeChild(f);
        if (sent) sentCard(lead); else readyCard(lead, plain);
      };
      if (!API) return done(false);
      post(lead).then(function (r) { if (!r.ok) throw 0; goal("chat_lead_sent"); done(true); }).catch(function () { done(false); });
    });
  }

  function leadText(l, cityKey) {
    return "Заявка с сайта tumanov-advokat.ru (виртуальный помощник). Тема: " + lab(TOPICS, l.topic) + ". Где: " + lab(CITY, cityKey) + ". Срочность: " +
      (l.urgency === "urgent" ? "срочно, нужен звонок сегодня" : "обычная") + ". Имя: " + l.name + ". Телефон: " + l.phone + "." + (l.message ? " Коротко: " + l.message : "");
  }
  function card() { var c = el("div", "tm-card"); c.tabIndex = -1; return c; }
  function sentCard(l) {
    var c = card(); c.appendChild(el("h2", "", "Заявка отправлена"));
    c.appendChild(el("p", "", "Адвокат перезвонит по номеру " + l.phone + ". Если ситуация срочная — позвоните сами: " + PHONE + ", круглосуточно."));
    var box = el("div", "tm-cacts"); act(box, "Позвонить: " + PHONE, "tel:" + PHONE_TEL, "tm-call", "chat_click_call"); c.appendChild(box);
    msgs.appendChild(c); scroll(); c.focus({ preventScroll: true });
    chips([["Другие вопросы", "__more"], ["Главное меню", "__menu"]]);
  }
  function copyText(t) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).catch(function () {}); return true; } } catch (e) {}
    try { var ta = el("textarea"); ta.value = t; ta.style.cssText = "position:fixed;left:-9999px"; document.body.appendChild(ta); ta.select(); var ok = document.execCommand("copy"); document.body.removeChild(ta); return ok; } catch (e) { return false; }
  }
  function readyCard(l, plain) {
    var c = card(); c.classList.add("tm-ready"); c.appendChild(el("h2", "", "Заявка готова — осталось отправить"));
    c.appendChild(el("p", "", "Заявка ещё не ушла адвокату. Чтобы она дошла, нажмите кнопку ниже и отправьте сообщение в мессенджере — после этого адвокат перезвонит по номеру " + l.phone + ". Срочно — просто позвоните: " + PHONE + ", круглосуточно."));
    var box = el("div", "tm-cacts");
    act(box, "Отправить в WhatsApp", "https://wa.me/" + WA + "?text=" + encodeURIComponent(plain), "tm-wa", "chat_click_wa");
    var tg = act(box, "Отправить в Telegram", TG, "", "chat_click_tg");
    act(box, "Позвонить: " + PHONE, "tel:" + PHONE_TEL, "tm-call", "chat_click_call");
    c.appendChild(box);
    var status = el("p", "tm-note"); status.setAttribute("role", "status"); c.appendChild(status);
    tg.addEventListener("click", function () { status.textContent = copyText(plain) ? "Текст заявки скопирован — вставьте его в чат Telegram и отправьте." : "Скопируйте текст заявки ниже и вставьте в чат Telegram."; });
    var cp = el("div", "tm-copy"); var lb = el("label", "", "Текст заявки (можно скопировать)"); var ta = el("textarea", "ym-hide-content ym-disable-keys"); ta.readOnly = true; ta.value = plain; ta.rows = 4; ta.id = "tm-f-copy"; lb.appendChild(ta); cp.appendChild(lb);
    var cb = el("button", "tm-link", "Скопировать текст"); cb.type = "button"; cb.addEventListener("click", function () { ta.select(); status.textContent = copyText(plain) ? "Скопировано." : "Выделите текст и скопируйте вручную."; });
    cp.appendChild(cb); c.appendChild(cp);
    var note = el("p", "tm-note"); note.appendChild(document.createTextNode("Если WhatsApp или Telegram у вас не открываются, позвоните или отправьте текст на почту "));
    var ml = el("a", "", MAIL); ml.href = "mailto:" + MAIL + "?subject=" + encodeURIComponent("Заявка с сайта") + "&body=" + encodeURIComponent(plain); note.appendChild(ml); note.appendChild(document.createTextNode("."));
    c.appendChild(note);
    msgs.appendChild(c); goal("chat_lead_ready");
    c.scrollIntoView({ block: "start" }); c.focus({ preventScroll: true });
    chips([["Другие вопросы", "__more"], ["Главное меню", "__menu"]]);
  }

  // ---------- открыть / закрыть ----------
  function open() {
    place(); dlg.classList.add("tm-open"); launch.style.display = "none"; launch.setAttribute("aria-expanded", "true");
    dlg.setAttribute("aria-modal", mobile() ? "true" : "false"); state.opened = true;
    if (mobile()) document.documentElement.classList.add("tm-lock");
    vv(); goal("chat_open");
    if (!msgs.childNodes.length) greet();
    var first = msgs.querySelector(".tm-chips button"); (first || inp).focus({ preventScroll: true });
  }
  function shut() {
    dlg.classList.remove("tm-open"); launch.style.display = ""; launch.setAttribute("aria-expanded", "false"); state.opened = false;
    document.documentElement.classList.remove("tm-lock"); vv(); launch.focus({ preventScroll: true });
  }
  function restart() { msgs.textContent = ""; state.history = []; state.last = null; greet(); var f = msgs.querySelector(".tm-chips button"); if (f) f.focus({ preventScroll: true }); }
  launch.addEventListener("click", open); close.addEventListener("click", shut); again.addEventListener("click", restart);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && state.opened) shut(); });
  document.addEventListener("click", function (e) { var t = e.target && e.target.closest ? e.target.closest("[data-open-assistant]") : null; if (t) { e.preventDefault(); if (!state.opened) open(); } });
  dlg.addEventListener("keydown", function (e) {
    if (e.key === "Tab" && mobile()) {
      var f = dlg.querySelectorAll("a[href],button:not([disabled]),input:not([tabindex='-1']),select,textarea");
      f = Array.prototype.filter.call(f, function (n) { return n.offsetParent !== null; });
      if (!f.length) return; var a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  });

  function boot() {
    if (!document.body) return;
    document.body.appendChild(root); place(); loadFaq();
    window.addEventListener("resize", function () { place(); vv(); });
    window.addEventListener("orientationchange", function () { setTimeout(function () { place(); vv(); }, 200); });
    if (window.visualViewport) { window.visualViewport.addEventListener("resize", vv); window.visualViewport.addEventListener("scroll", vv); }
    var bar = document.querySelector(".mobile-cta");
    if (bar && window.ResizeObserver) new ResizeObserver(place).observe(bar);
    window.addEventListener("load", place);
    window.TumanovChat = { open: open, close: shut };
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
