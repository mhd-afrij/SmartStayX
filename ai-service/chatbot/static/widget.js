/* Hotel chat bubble. Add to ANY website with ONE line:
   <script src="https://YOUR-SERVER/static/widget.js"></script>          */
(function () {
  var API = new URL(document.currentScript.src).origin;
  var sid;
  try {
    sid = localStorage.getItem("hotel_sid");
    if (!sid) { sid = "s" + Math.random().toString(36).slice(2) + Date.now(); localStorage.setItem("hotel_sid", sid); }
  } catch (e) { sid = "s" + Math.random().toString(36).slice(2) + Date.now(); }

  var css = document.createElement("style");
  css.textContent =
    "#hb-btn{position:fixed;right:20px;bottom:20px;width:60px;height:60px;border-radius:50%;border:0;background:#0f766e;color:#fff;font-size:28px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.3);z-index:99999}" +
    "#hb-box{position:fixed;right:20px;bottom:90px;width:340px;max-width:calc(100vw - 40px);height:480px;max-height:70vh;background:#fff;border-radius:14px;box-shadow:0 8px 30px rgba(0,0,0,.3);display:none;flex-direction:column;overflow:hidden;font-family:system-ui,sans-serif;z-index:99999}" +
    "#hb-head{background:#0f766e;color:#fff;padding:12px 14px;font-weight:600}" +
    "#hb-msgs{flex:1;overflow-y:auto;padding:12px;background:#f3f4f6}" +
    ".hb-m{max-width:85%;margin:6px 0;padding:8px 12px;border-radius:12px;font-size:14px;line-height:1.4;white-space:pre-wrap;word-wrap:break-word}" +
    ".hb-u{background:#0f766e;color:#fff;margin-left:auto}.hb-b{background:#fff;color:#111}" +
    "#hb-form{display:flex;border-top:1px solid #ddd}" +
    "#hb-in{flex:1;border:0;padding:12px;font-size:14px;outline:none}" +
    "#hb-send{border:0;background:#0f766e;color:#fff;padding:0 16px;cursor:pointer}";
  document.head.appendChild(css);

  var btn = document.createElement("button"); btn.id = "hb-btn"; btn.textContent = "💬";
  var box = document.createElement("div"); box.id = "hb-box";
  box.innerHTML = '<div id="hb-head">Hotel Assistant (24/7)</div><div id="hb-msgs"></div>' +
    '<form id="hb-form"><input id="hb-in" placeholder="Type your message..." autocomplete="off" maxlength="500"><button id="hb-send">Send</button></form>';
  document.body.appendChild(btn); document.body.appendChild(box);

  var msgs = box.querySelector("#hb-msgs"), input = box.querySelector("#hb-in");
  function add(text, who) {
    var d = document.createElement("div"); d.className = "hb-m " + (who === "u" ? "hb-u" : "hb-b");
    d.textContent = text; msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; return d;
  }
  add("Hello! 👋 I can help you book a room, answer questions, request services or suggest things to do. How can I help?", "b");

  btn.onclick = function () { box.style.display = box.style.display === "flex" ? "none" : "flex"; if (box.style.display === "flex") input.focus(); };
  box.querySelector("#hb-form").onsubmit = function (e) {
    e.preventDefault();
    var text = input.value.trim(); if (!text) return;
    input.value = ""; add(text, "u");
    var wait = add("...", "b");
    fetch(API + "/chat", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: sid, message: text }) })
      .then(function (r) { return r.json(); })
      .then(function (j) { wait.textContent = j.reply; msgs.scrollTop = msgs.scrollHeight; })
      .catch(function () { wait.textContent = "Connection problem. Please try again."; });
  };
})();
