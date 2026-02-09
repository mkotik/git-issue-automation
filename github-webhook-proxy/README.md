# GitHub Webhook Proxy → Kilo

A lightweight Node.js server that receives GitHub webhook events, verifies their signature, filters them by your username, and forwards matching events to a Kilo webhook endpoint.

## Forwarded Events

| GitHub Event        | Action    | Forwarded As              |
|---------------------|-----------|---------------------------|
| `issues`            | `opened`  | `issue_opened`            |
| `issue_comment`     | `created` | `issue_comment_created`   |

Only events authored by the configured `GITHUB_USERNAME` are forwarded; all others are silently ignored with a `200 OK`.

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy the example file and fill in your values:

```bash
cp .env.example .env
```

| Variable                | Required | Description                                      |
|-------------------------|----------|--------------------------------------------------|
| `GITHUB_WEBHOOK_SECRET` | Yes      | The secret you set in your GitHub webhook config  |
| `GITHUB_USERNAME`       | Yes      | Your GitHub username (used to filter events)      |
| `KILO_WEBHOOK_URL`      | Yes      | The URL Kilo exposes for incoming webhooks        |
| `PORT`                  | No       | Server port (default `3000`)                      |

### 3. Start the server

```bash
# Production
npm start

# Development (auto-restart on file changes, Node ≥ 18.11)
npm run dev
```

### 4. Configure GitHub

1. Go to your repository → **Settings** → **Webhooks** → **Add webhook**.
2. Set **Payload URL** to `https://<your-host>/github/webhook`.
3. Set **Content type** to `application/json`.
4. Set **Secret** to the same value as `GITHUB_WEBHOOK_SECRET`.
5. Under **Which events would you like to trigger this webhook?**, choose **Let me select individual events** and check:
   - **Issues**
   - **Issue comments**
6. Click **Add webhook**.

## How It Works

1. GitHub sends a `POST` to `/github/webhook` with an HMAC-SHA256 signature in the `x-hub-signature-256` header.
2. The server verifies the signature against `GITHUB_WEBHOOK_SECRET`.
3. If the event is an issue opened or a comment created **by your user**, the payload is wrapped and forwarded to `KILO_WEBHOOK_URL`.
4. All other events return `200 OK` without forwarding.

## License

MIT
