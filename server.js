require("dotenv").config();

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = process.env.PORT || 3000;

const publicDir = path.join(__dirname, "public");
const dbPath = path.join(__dirname, "data", "db.json");

/* ===================== ENV ===================== */

const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN;

if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !ADMIN_TOKEN) {
  console.warn("⚠️ Missing required environment variables!");
}

/* ===================== DATA ===================== */

const plans = [
  {
    id: 'starter',
    name: 'Starter',
    price: 1499,
    period: 'month',
    description: 'Perfect for beginners building a consistent routine.',
    features: [
      'Gym floor access',
      'Locker access',
      '1 fitness assessment',
      'Mobile workout plan'
    ]
  },
  {
    id: 'pro',
    name: 'Pro Athlete',
    price: 2499,
    period: 'month',
    popular: true,
    description: 'Our best value plan with classes and coaching support.',
    features: [
      'Everything in Starter',
      'Unlimited group classes',
      '2 personal training sessions',
      'Nutrition guidance'
    ]
  },
  {
    id: 'elite',
    name: 'Elite',
    price: 4499,
    period: 'month',
    description: 'Premium transformation plan with dedicated coaching.',
    features: [
      'Everything in Pro',
      '8 personal training sessions',
      'Priority class booking',
      'Monthly body composition report'
    ]
  }
];

const classes = [
  {
    id: 1,
    name: 'HIIT Blast',
    time: 'Mon/Wed/Fri · 6:30 AM',
    duration: '45 min',
    level: 'Intermediate',
    icon: '⚡'
  },
  {
    id: 2,
    name: 'Strength Lab',
    time: 'Tue/Thu · 7:00 PM',
    duration: '60 min',
    level: 'All levels',
    icon: '🏋️'
  },
  {
    id: 3,
    name: 'Yoga Flow',
    time: 'Daily · 8:00 AM',
    duration: '50 min',
    level: 'Beginner',
    icon: '🧘'
  },
  {
    id: 4,
    name: 'Spin Rush',
    time: 'Sat/Sun · 9:30 AM',
    duration: '40 min',
    level: 'Advanced',
    icon: '🚴'
  }
];

const trainers = [
  {
    id: 1,
    name: 'Aarav Mehta',
    role: 'Strength Coach',
    experience: '8 years',
    specialty: 'Muscle gain & powerlifting',
    avatar: 'AM'
  },
  {
    id: 2,
    name: 'Nisha Rao',
    role: 'Yoga Instructor',
    experience: '6 years',
    specialty: 'Mobility & mindfulness',
    avatar: 'NR'
  },
  {
    id: 3,
    name: 'Kabir Singh',
    role: 'Transformation Coach',
    experience: '10 years',
    specialty: 'Fat loss & nutrition',
    avatar: 'KS'
  }
];

/* ===================== DB ===================== */

function ensureDb() {
  const dir = path.dirname(dbPath);

  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  if (!fs.existsSync(dbPath)) {
    fs.writeFileSync(
      dbPath,
      JSON.stringify({ leads: [], memberships: [] }, null, 2)
    );
  }
}

function readDb() {
  ensureDb();
  try {
    return JSON.parse(fs.readFileSync(dbPath, "utf-8"));
  } catch {
    return { leads: [], memberships: [] };
  }
}

function writeDb(db) {
  ensureDb();
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
}

/* ===================== HELPERS ===================== */

function sendJson(res, status, data) {
  const body = JSON.stringify(data);

  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": process.env.CLIENT_URL || "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });

  res.end(body);
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";

    req.on("data", (chunk) => {
      data += chunk;

      if (data.length > 1_000_000) {
        req.destroy();
        reject(new Error("Payload too large"));
      }
    });

    req.on("end", () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });

    req.on("error", reject);
  });
}

const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || ""));
const clean = (v) => String(v || "").trim();

/* ===================== VALIDATION ===================== */

function validateLead(body) {
  const name = clean(body.name);
  const email = clean(body.email).toLowerCase();
  const phone = clean(body.phone);
  const goal = clean(body.goal);
  const message = clean(body.message);

  if (name.length < 2) return { error: "Invalid name" };
  if (!isEmail(email)) return { error: "Invalid email" };
  if (phone.length < 7) return { error: "Invalid phone" };
  if (!goal) return { error: "Goal required" };

  return { value: { name, email, phone, goal, message } };
}

function validateMembership(body) {
  const name = clean(body.name);
  const email = clean(body.email).toLowerCase();
  const planId = clean(body.planId);

  const plan = plans.find((p) => p.id === planId);

  if (name.length < 2) return { error: "Invalid name" };
  if (!isEmail(email)) return { error: "Invalid email" };
  if (!plan) return { error: "Invalid plan" };

  return {
    value: {
      name,
      email,
      planId,
      planName: plan.name,
      price: plan.price,
    },
  };
}

/* ===================== STATIC FILES ===================== */

function serveStatic(req, res) {
  let filePath = decodeURIComponent(req.url.split("?")[0]);

  if (filePath === "/") filePath = "/index.html";
  if (filePath === "/admin") filePath = "/admin.html";

  const fullPath = path.normalize(path.join(publicDir, filePath));

  if (!fullPath.startsWith(publicDir)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  fs.readFile(fullPath, (err, content) => {
    if (err) {
      res.writeHead(404);
      return res.end("Not Found");
    }

    const ext = path.extname(fullPath);

    const types = {
      ".html": "text/html",
      ".css": "text/css",
      ".js": "application/javascript",
      ".json": "application/json",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".svg": "image/svg+xml",
    };

    res.writeHead(200, {
      "Content-Type": types[ext] || "application/octet-stream",
    });

    res.end(content);
  });
}

/* ===================== SERVER ===================== */

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  // CORS preflight
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": process.env.CLIENT_URL || "*",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    return res.end();
  }

  try {
    /* ===== HEALTH CHECK ===== */
    if (url.pathname === "/api/health") {
      return sendJson(res, 200, { ok: true });
    }

    /* ===== STATIC DATA ===== */
    if (url.pathname === "/api/plans") return sendJson(res, 200, { plans });
    if (url.pathname === "/api/classes") return sendJson(res, 200, { classes });
    if (url.pathname === "/api/trainers") return sendJson(res, 200, { trainers });

    /* ===== LEADS ===== */
    if (url.pathname === "/api/leads") {
      const body = await parseBody(req);
      const result = validateLead(body);

      if (result.error) return sendJson(res, 400, { error: result.error });

      const db = readDb();

      const lead = {
        id: crypto.randomUUID(),
        ...result.value,
        createdAt: new Date().toISOString(),
      };

      db.leads.unshift(lead);
      writeDb(db);

      return sendJson(res, 201, { message: "Saved", lead });
    }

    /* ===== MEMBERSHIP ===== */
    if (url.pathname === "/api/memberships") {
      const body = await parseBody(req);
      const result = validateMembership(body);

      if (result.error) return sendJson(res, 400, { error: result.error });

      const db = readDb();

      const membership = {
        id: crypto.randomUUID(),
        ...result.value,
        status: "pending",
        createdAt: new Date().toISOString(),
      };

      db.memberships.unshift(membership);
      writeDb(db);

      return sendJson(res, 201, { message: "Created", membership });
    }

    /* ===== ADMIN LOGIN ===== */
    if (url.pathname === "/api/admin/login") {
      const body = await parseBody(req);

      if (
        body.email !== ADMIN_EMAIL ||
        body.password !== ADMIN_PASSWORD
      ) {
        return sendJson(res, 401, { error: "Invalid credentials" });
      }

      return sendJson(res, 200, {
        token: ADMIN_TOKEN,
        admin: { email: ADMIN_EMAIL },
      });
    }

    /* ===== ADMIN DATA ===== */
    if (url.pathname === "/api/admin/submissions") {
      if (url.searchParams.get("token") !== ADMIN_TOKEN) {
        return sendJson(res, 401, { error: "Unauthorized" });
      }

      return sendJson(res, 200, readDb());
    }

    /* ===== FALLBACK ===== */
    if (url.pathname.startsWith("/api/")) {
      return sendJson(res, 404, { error: "Not found" });
    }

    serveStatic(req, res);
  } catch (err) {
    console.error("Server error:", err);
    sendJson(res, 500, { error: "Internal server error" });
  }
});

/* ===================== START ===================== */

server.listen(PORT, () => {
  ensureDb();

  const BASE_URL =
    process.env.RENDER_EXTERNAL_URL ||
    `http://localhost:${PORT}`;

  console.log("🚀 Server running");
  console.log("Base URL:", BASE_URL);
  console.log("Admin:", `${BASE_URL}/admin`);
});