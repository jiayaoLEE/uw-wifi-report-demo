import { LOCATIONS } from "./locations.js";

const base = document.getElementById("base");
const posters = document.getElementById("posters");
// ?base=<report page link> lets the posters point at an address a phone can open.
base.value = new URLSearchParams(location.search).get("base") || new URL("index.html", location.href).href;

function render() {
  posters.innerHTML = "";
  for (const loc of LOCATIONS) {
    const url = `${base.value}?loc=${encodeURIComponent(loc.id)}`;
    const card = document.createElement("div");
    card.className = "poster";
    card.innerHTML = `
      <p class="head">Wi-Fi not working here?</p>
      <p class="sub">Scan to tell UW-IT. Takes 10 seconds.</p>
      <div class="qr" role="img" aria-label="QR code for ${loc.label}"></div>
      <p class="where">${loc.label}</p>
      <p class="url">${url}</p>
      <p class="fine">Student pilot · No sign-in · Location ${loc.id}</p>`;
    posters.appendChild(card);
    if (window.QRCode) {
      new window.QRCode(card.querySelector(".qr"), { text: url, width: 340, height: 340, correctLevel: window.QRCode.CorrectLevel.M });
    } else {
      card.querySelector(".qr").textContent = "QR library didn't load. Check the internet connection.";
    }
  }
}

base.addEventListener("change", render);
document.getElementById("print").addEventListener("click", () => window.print());
render();
