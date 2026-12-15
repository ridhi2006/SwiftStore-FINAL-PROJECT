
const OTP_API = (import.meta.env?.VITE_API_BASE_URL || "http://localhost:5000") + "/api/otp";

async function postOtp(path, data) {
  const response = await fetch(`${OTP_API}/${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(data)
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.message || "OTP request failed"
    );
  }

  return result;
}

export const otpService = {
  send(email, name) {
    return postOtp("send", { email, name });
  },

  verify(email, otp) {
    return postOtp("verify", { email, otp });
  }
};
