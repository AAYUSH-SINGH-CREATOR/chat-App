import https from "https";
import {
  SMS_PROVIDER,
  TEXTBEE_API_KEY,
  TEXTBEE_DEVICE_ID,
} from "../config/env";

function postJsonIPv4(
  url: string,
  headers: Record<string, string>,
  body: unknown
): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const req = https.request(
      url,
      {
        method: "POST",
        family: 4,
        headers: {
          ...headers,
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(payload),
        },
        timeout: 15000,
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => {
          data += chunk;
        });
        res.on("end", () => {
          resolve({ status: res.statusCode ?? 0, text: data });
        });
      }
    );

    req.on("timeout", () => {
      req.destroy(new Error("TextBee request timed out"));
    });
    req.on("error", reject);
    req.write(payload);
    req.end();
  });
}

export const sendSms = async (phone: string, message: string) => {
  if (SMS_PROVIDER !== "textbee") {
    console.log(`[DEV SMS] to ${phone}: ${message}`);
    return;
  }

  const url = `https://api.textbee.dev/api/v1/gateway/devices/${TEXTBEE_DEVICE_ID}/send-sms`;
  const res = await postJsonIPv4(
    url,
    { "x-api-key": TEXTBEE_API_KEY },
    { recipients: [phone], message }
  );

  if (res.status < 200 || res.status >= 300) {
    throw new Error(`TextBee error ${res.status}: ${res.text}`);
  }

  console.log(`[TEXTBEE SMS] sent to ${phone}`);
};
