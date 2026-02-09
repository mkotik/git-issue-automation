import express from "express";
import crypto from "crypto";
import fetch from "node-fetch";

const app = express();

// IMPORTANT: raw body needed for signature verification
app.use(
  express.json({
    verify: (req, res, buf) => {
      req.rawBody = buf;
    }
  })
);

const {
  GITHUB_WEBHOOK_SECRET,
  GITHUB_USERNAME,
  KILO_WEBHOOK_URL,
  PORT = 3000
} = process.env;

// ----------------------------
// GitHub signature verification
// ----------------------------
function verifySignature(req) {
  const signature = req.headers["x-hub-signature-256"];
  if (!signature) return false;

  const hmac = crypto.createHmac("sha256", GITHUB_WEBHOOK_SECRET);
  const digest =
    "sha256=" + hmac.update(req.rawBody).digest("hex");

  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(digest)
  );
}

// ----------------------------
// Forward to Kilo
// ----------------------------
async function forwardToKilo(payload) {
  const res = await fetch(KILO_WEBHOOK_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Kilo webhook failed: ${text}`);
  }
}

// ----------------------------
// Main webhook handler
// ----------------------------
app.post("/github/webhook", async (req, res) => {
  try {
    if (!verifySignature(req)) {
      return res.status(401).send("Invalid signature");
    }

    const event = req.headers["x-github-event"];
    const payload = req.body;

    // ---- ISSUE OPENED ----
    if (event === "issues" && payload.action === "opened") {
      const author = payload.issue.user.login;

      if (author !== GITHUB_USERNAME) {
        return res.status(200).send("Ignored: not your issue");
      }

      await forwardToKilo({
        type: "issue_opened",
        githubEvent: payload
      });

      return res.status(200).send("Forwarded issue_opened");
    }

    // ---- ISSUE COMMENT ----
    if (
      event === "issue_comment" &&
      payload.action === "created"
    ) {
      const commenter = payload.comment.user.login;

      if (commenter !== GITHUB_USERNAME) {
        return res.status(200).send("Ignored: not your comment");
      }

      await forwardToKilo({
        type: "issue_comment_created",
        githubEvent: payload
      });

      return res.status(200).send("Forwarded issue_comment_created");
    }

    return res.status(200).send("Ignored event");
  } catch (err) {
    console.error(err);
    res.status(500).send("Server error");
  }
});

// ----------------------------
// Health check for Railway
// ----------------------------
app.get("/", (req, res) => {
  res.status(200).json({ status: "ok", service: "github-webhook-proxy" });
});

// ----------------------------
app.listen(PORT, () => {
  console.log(`Webhook server listening on ${PORT}`);
});
