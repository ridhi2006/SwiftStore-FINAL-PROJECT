import React from 'react';
import { otpService } from '../../services/otp-service.js';
import { mountDialog } from '../../app/reactRoots.jsx';
export function openOtpPopup(email, name) {
  return new Promise((resolve, reject) => {
    const backdrop = document.createElement("div");

    backdrop.className = "ss-otp-backdrop";

    document.body.append(backdrop);
    const removeDialog = mountDialog(backdrop, (<>
      <section className="ss-otp-box" role="dialog" aria-modal="true" aria-labelledby="ss-otp-title">

        <button type="button" className="ss-otp-close" aria-label="Close verification">✕</button>

        <div className="ss-otp-icon">✉️</div>

        <h2 id="ss-otp-title">Verify your email</h2>

        <p>
          We've sent a 6-digit verification code to
          <strong className="ss-otp-email"></strong>
        </p>

        <form id="ss-otp-form">
          <label htmlFor="ss-otp-code">
            Verification code
          </label>

          <input id="ss-otp-code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength="6" pattern="[0-9]{6}" placeholder="Enter 6-digit OTP" required={true} />

          <p className="ss-otp-error" role="alert"></p>

          <button type="submit" className="ss-otp-verify">
            Verify & Continue →
          </button>
        </form>

        <button type="button" className="ss-otp-resend">
          Resend code
        </button>

        <small>
          Code expires in 5 minutes.
        </small>
      </section>
     </>));

    backdrop.querySelector(".ss-otp-email")
      .textContent = email;

    const input = backdrop.querySelector("#ss-otp-code");
    const error = backdrop.querySelector(".ss-otp-error");
    const verifyBtn = backdrop.querySelector(".ss-otp-verify");
    const resendBtn = backdrop.querySelector(".ss-otp-resend");

    let finished = false;

    function finish(err) {
      if (finished) return;

      finished = true;
      document.removeEventListener("keydown", onKeydown);
      removeDialog();

      if (err) reject(err);
      else resolve();
    }

    backdrop.querySelector(".ss-otp-close")
      .addEventListener("click", () => {
        finish(new Error("Verification cancelled"));
      });

    backdrop.addEventListener("click", event => {
      if (event.target === backdrop) {
        finish(new Error("Verification cancelled"));
      }
    });

    const onKeydown = event => {
      if (event.key === "Escape") {
        document.removeEventListener("keydown", onKeydown);
        finish(new Error("Verification cancelled"));
      }
    };

    document.addEventListener("keydown", onKeydown);

    backdrop.querySelector("#ss-otp-form")
      .addEventListener("submit", async event => {
        event.preventDefault();

        const code = input.value.trim();

        if (!/^\d{6}$/.test(code)) {
          error.textContent =
            "Please enter a valid 6-digit code.";
          return;
        }

        verifyBtn.disabled = true;
        verifyBtn.textContent = "Verifying...";
        error.textContent = "";

        try {
          await otpService.verify(email, code);

          document.removeEventListener(
            "keydown", onKeydown
          );

          finish();

        } catch (err) {
          error.textContent = err.message;
          verifyBtn.disabled = false;
          verifyBtn.textContent =
            "Verify & Continue →";
        }
      });

    resendBtn.addEventListener("click", async () => {
      resendBtn.disabled = true;
      error.textContent = "";

      try {
        await otpService.send(email, name);
        error.style.color = "#14894d";
        error.textContent = "New OTP sent!";
      } catch (err) {
        error.style.color = "#cb3434";
        error.textContent = err.message;
      } finally {
        resendBtn.disabled = false;
      }
    });

    input.focus();
  });
}
