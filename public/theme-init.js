// SPDX-License-Identifier: Apache-2.0
(function () {
  try {
    if (window.top !== window.self) {
      document.documentElement.textContent = "Framing is disabled.";
      return;
    }
    var saved = localStorage.getItem("cascade-theme");
    var t = saved === "light" || saved === "dark"
      ? saved
      : (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    document.documentElement.setAttribute("data-theme", t);
  } catch (e) {
    document.documentElement.setAttribute("data-theme", "dark");
  }
})();
