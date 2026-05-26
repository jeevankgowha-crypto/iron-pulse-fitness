# IRON PULSE FITNESS Backend Guide

This project now has a simple Node backend and admin dashboard.

## Run locally

```powershell
npm start
```

Then open:

- Website: `http://localhost:3000`
- Admin dashboard: `http://localhost:3000/admin.html`

Default admin password:

```text
admin123
```

To change it when starting the server:

```powershell
$env:ADMIN_PASSWORD="your-new-password"; npm start
```

## API endpoints

- `POST /api/contact` saves contact form data.
- `POST /api/join` saves join popup data.
- `GET /api/leads` returns saved leads. Requires `x-admin-password`.
- `DELETE /api/leads/:id` deletes one lead. Requires `x-admin-password`.

Data is stored in:

```text
data/leads.json
```

## Connect your website forms

Your `index.html` is currently missing from this folder. When you place it back,
the forms should submit to these endpoints:

```js
await fetch("/api/contact", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    name: "Customer name",
    phone: "Customer phone",
    "fitness-goal": "Weight loss",
    message: "Customer message"
  })
});

await fetch("/api/join", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    "full-name": "Customer name",
    phone: "Customer phone",
    "preferred-plan": "Pro"
  })
});
```

## Hosting note

This backend will not run on normal Netlify static hosting. Use a backend host
such as Render, Railway, or a VPS. Netlify can still host the frontend, but the
frontend must submit to the backend URL.

## Recommended deployment: Render

Deploy the whole folder as one Node web service.

Render settings:

```text
Build Command: npm install
Start Command: npm start
```

Environment variables:

```text
ADMIN_PASSWORD=choose-a-strong-password
DATA_DIR=/var/data
```

Add a persistent disk in Render and mount it at:

```text
/var/data
```

Without a persistent disk, saved leads may disappear when the server restarts.
