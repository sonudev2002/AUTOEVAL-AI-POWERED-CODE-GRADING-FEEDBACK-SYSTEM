const byId = (id) => document.getElementById(id);
const password = byId("register-password");
password.insertAdjacentHTML(
  "afterend",
  '<meter aria-label="Password strength" min="0" max="4" value="0"></meter>',
);
password.oninput = () =>
  (password.nextElementSibling.value = [
    password.value.length >= 8,
    password.value.length >= 12,
    /\d/.test(password.value),
    /[^a-z0-9]/i.test(password.value),
  ].filter(Boolean).length);
for (const prefix of ["", "fp-"]) {
  const field = byId(prefix + "otp"),
    button = byId(prefix + "resend-btn") || byId("resend-otp-btn");
  Object.assign(field, {
    inputMode: "numeric",
    autocomplete: "one-time-code",
    className: "otpcode",
  });
  field.oninput = () =>
    (field.value = field.value.replace(/\D/g, "").slice(0, 6));
  let timer;
  new MutationObserver(() => {
    if (
      field.closest("form").classList.contains("visible") &&
      field.parentElement.style.display === "block"
    ) {
      clearInterval(timer);
      let seconds = 30;
      button.disabled = true;
      field.value = "";
      field.focus();
      const tick = () => {
        button.textContent = seconds
          ? "Resend in " + seconds + "s"
          : "Resend OTP";
        if (!seconds--) {
          button.disabled = false;
          clearInterval(timer);
        }
      };
      tick();
      timer = setInterval(tick, 1000);
    }
  }).observe(field.parentElement, {
    attributes: true,
    attributeFilter: ["style"],
  });
}
const confirmField = byId("confirm_password");
function matchPasswords() {
  confirmField.setCustomValidity(
    password.value === confirmField.value ? "" : "Passwords must match",
  );
}
for (const el of [password, confirmField])
  el.addEventListener("input", matchPasswords);
const email = byId("login-email"),
  remember = byId("remember-email");
try {
  email.value = localStorage.getItem("ae.email") || "";
  remember.checked = !!email.value;
  email.form.addEventListener("submit", () => {
    if (remember.checked) localStorage.setItem("ae.email", email.value);
    else localStorage.removeItem("ae.email");
  });
} catch {}
const columns = [...signupForm.querySelectorAll(".form-column")];
const tabs = document.createElement("div");
tabs.className = "registration-steps";
tabs.innerHTML =
  '<button type="button">1 · Account</button><button type="button">2 · Profile</button>';
signupForm.querySelector(".form-grid").before(tabs);
const nextStep = document.createElement("button");
nextStep.type = "button";
nextStep.className = "primary";
nextStep.textContent = "Continue →";
columns[0].append(nextStep);
function step(i) {
  columns.forEach((col, k) => {
    col.hidden = i !== k;
    tabs.children[k].setAttribute("aria-current", i === k ? "step" : "false");
  });
  signupForm.querySelector(".form-actions").hidden = i === 0;
}
tabs.children[0].onclick = () => step(0);
nextStep.onclick = tabs.children[1].onclick = () => {
  for (const x of columns[0].querySelectorAll("input"))
    if (!x.reportValidity()) return;
  step(1);
};
byId("register-mobile").pattern = "[0-9]{10}";
signupForm.addEventListener(
  "invalid",
  (e) => step(columns[0].contains(e.target) ? 0 : 1),
  true,
);
signupForm.addEventListener("reset", () => {
  setSignupStep("initial");
  step(0);
  confirmField.setCustomValidity("");
});
signupForm.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && columns[0].contains(e.target)) {
    e.preventDefault();
    nextStep.click();
  }
});
step(0);
for (const field of [byId("register-email"), byId("register-mobile")])
  field.addEventListener("input", () => setSignupStep("initial"));
byId("forget_email").addEventListener("input", () => setForgetStep("initial"));
