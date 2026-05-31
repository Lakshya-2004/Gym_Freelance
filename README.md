# FlexForge Gym Website

A responsive full-stack gym website with a polished frontend and a Node.js backend API.

## Features

- Responsive landing page with hero, programs, trainers, pricing, BMI calculator, and contact sections
- Backend API using only built-in Node.js modules
- JSON file storage for trial leads and membership requests
- Form validation on backend
- Mobile navigation and animated reveal effects
- Admin submissions endpoint protected by a simple token

## Project structure

```txt
gym-website/
├── data/
│   └── db.json
├── public/
│   ├── app.js
│   ├── index.html
│   └── styles.css
├── package.json
├── README.md
└── server.js
```

## Run locally

```bash
cd gym-website
npm start
```

Open:

```txt
http://localhost:3000
```

## API routes

| Method | Route | Description |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/plans` | Membership plans |
| GET | `/api/classes` | Class schedule |
| GET | `/api/trainers` | Trainer list |
| POST | `/api/leads` | Save free trial/contact lead |
| POST | `/api/memberships` | Save membership request |
| GET | `/api/admin/submissions?token=demo-admin` | View saved leads and memberships |

Set a custom admin token before starting the server:

```bash
ADMIN_TOKEN=my-secret-token npm start
```

## Example POST body

```json
{
  "name": "Priya Sharma",
  "email": "priya@example.com",
  "phone": "9876543210",
  "goal": "Fat loss",
  "message": "I want to join morning classes."
}
```
