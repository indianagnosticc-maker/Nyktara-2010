import { getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  onSnapshot,
  addDoc,
  collection,
  serverTimestamp,
} from "/js/fs.js";

async function waitForApp() {
  for (let i = 0; i < 100; i++) {
    try {
      return getApp();
    } catch (err) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  return null;
}

const app = await waitForApp();

if (app) {
  const auth = getAuth(app);
  const db = getFirestore(app);
  const byId = (id) => document.getElementById(id);
  const overlay = byId("yukiFbOverlay");

  let user = null;
  let popupVersion = 0;
  let enabled = false;
  let rating = 0;
  let unsubSettings = null;
  let visible = false;
  let minAccountAgeMs = 2 * 60 * 60 * 1000;
  let checkTimer = null;

  const getFaces = () => document.querySelectorAll("#yukiFbFaces button");
  const seenKey = () => "yuki_fb_seen_" + (user ? user.uid : "");

  function accountAgeMs() {
    const created = user && user.metadata ? Date.parse(user.metadata.creationTime) : NaN;
    return isNaN(created) ? -1 : Date.now() - created;
  }

  function getSeenVersion() {
    try {
      return Number(localStorage.getItem(seenKey())) || 0;
    } catch (err) {
      return 0;
    }
  }

  function markSeen() {
    try {
      localStorage.setItem(seenKey(), String(popupVersion));
    } catch (err) {
      console.warn(err);
    }
  }

  function paintFaces(selected) {
    getFaces().forEach((btn) => {
      btn.classList.toggle("sel", Number(btn.dataset.r) === selected);
    });
  }

  function show() {
    if (visible) return;
    visible = true;
    rating = 0;
    paintFaces(0);
    byId("yukiFbText").value = "";
    byId("yukiFbErr").textContent = "";
    document.querySelector("input[name=yukiFbFollow][value=yes]").checked = true;
    byId("yukiFbForm").style.display = "";
    byId("yukiFbThanks").style.display = "none";
    byId("yukiFbSend").disabled = false;
    overlay.classList.add("show");
    requestAnimationFrame(() => requestAnimationFrame(() => overlay.classList.add("in")));
  }

  function hide() {
    visible = false;
    overlay.classList.remove("in");
    setTimeout(() => {
      if (!visible) overlay.classList.remove("show");
    }, 240);
  }

  function checkSchedule() {
    clearTimeout(checkTimer);
    if (!user || !enabled) {
      if (visible) hide();
      return;
    }
    if (getSeenVersion() >= popupVersion) return;

    const age = accountAgeMs();
    if (age < 0) return;
    if (age < minAccountAgeMs) {
      if (visible) hide();
      checkTimer = setTimeout(checkSchedule, Math.min(minAccountAgeMs - age + 1000, 2147e6));
      return;
    }
    show();
  }

  function dismiss() {
    markSeen();
    hide();
  }

  byId("yukiFbClose").addEventListener("click", dismiss);
  byId("yukiFbCancel").addEventListener("click", dismiss);

  getFaces().forEach((btn) => {
    btn.addEventListener("click", () => {
      rating = Number(btn.dataset.r);
      paintFaces(rating);
      byId("yukiFbErr").textContent = "";
    });
  });

  byId("yukiFbSend").addEventListener("click", async () => {
    if (!rating) {
      byId("yukiFbErr").textContent = "Please pick a face first.";
      return;
    }

    const sendBtn = byId("yukiFbSend");
    sendBtn.disabled = true;
    byId("yukiFbErr").textContent = "";

    try {
      let profile = {};
      try {
        const snap = await getDoc(doc(db, "users", user.uid));
        if (snap.exists()) profile = snap.data();
      } catch (err) {
        console.warn(err);
      }

      let photoURL = "";
      try {
        photoURL =
          profile.photoURL && window.pfpSrc ? window.pfpSrc(profile.photoURL) : profile.photoURL || "";
        if (!photoURL && window.pfpFallback) {
          photoURL = window.pfpFallback({ ...profile, uid: user.uid });
        }
        if (photoURL && !/^(data:|https?:)/i.test(photoURL)) {
          photoURL = new URL(photoURL, location.href).href;
        }
        if (photoURL.length > 3e5) photoURL = "";
      } catch (err) {
        photoURL = "";
      }

      await addDoc(collection(db, "feedback"), {
        uid: user.uid,
        photoURL: photoURL,
        username: profile.username || "",
        displayName: profile.display || profile.username || "",
        email: user.email || profile.email || "",
        rating: rating,
        comment: byId("yukiFbText").value.trim(),
        followUp: document.querySelector("input[name=yukiFbFollow]:checked").value === "yes",
        popupVersion: popupVersion,
        createdAt: serverTimestamp(),
      });

      markSeen();
      byId("yukiFbForm").style.display = "none";
      byId("yukiFbThanks").style.display = "block";
      setTimeout(hide, 1300);
    } catch (err) {
      console.error("feedback failed", err);
      byId("yukiFbErr").textContent = "Could not send. Check your internet and try again.";
      sendBtn.disabled = false;
    }
  });

  onAuthStateChanged(auth, (currentUser) => {
    user = currentUser;
    unsubSettings && unsubSettings();
    unsubSettings = null;
    if (!currentUser) {
      enabled = false;
      if (visible) hide();
      return;
    }
    unsubSettings = onSnapshot(
      doc(db, "appSettings", "feedback"),
      (snap) => {
        const data = snap.exists() ? snap.data() : {};
        enabled = data.popupEnabled === true;
        minAccountAgeMs =
          Number(data.minAccountAgeMs) >= 0 && data.minAccountAgeMs != null
            ? Number(data.minAccountAgeMs)
            : 2 * 60 * 60 * 1000;
        popupVersion =
          Number(data.popupVersion) ||
          (data.updatedAt && data.updatedAt.toMillis ? data.updatedAt.toMillis() : 1);
        checkSchedule();
      },
      (err) => console.warn("feedback setting not readable", err)
    );
  });
}
