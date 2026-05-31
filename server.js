require('dotenv').config();

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;

const publicDir = path.join(__dirname, 'public');

const dbPath = path.join(
  __dirname,
  'data',
  'db.json'
);

const plans = [
  {
    id: 'starter',
    name: 'Starter',
    price: 1499,
    period: 'month',
    description:
      'Perfect for beginners building a consistent routine.',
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
    description:
      'Our best value plan with classes and coaching support.',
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
    description:
      'Premium transformation plan with dedicated coaching.',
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

function ensureDb() {
  if (
    !fs.existsSync(path.dirname(dbPath))
  ) {
    fs.mkdirSync(path.dirname(dbPath), {
      recursive: true
    });
  }

  if (!fs.existsSync(dbPath)) {
    fs.writeFileSync(
      dbPath,
      JSON.stringify(
        {
          leads: [],
          memberships: []
        },
        null,
        2
      )
    );
  }
}

function readDb() {
  ensureDb();

  try {
    return JSON.parse(
      fs.readFileSync(dbPath, 'utf8')
    );
  } catch (error) {
    return {
      leads: [],
      memberships: []
    };
  }
}

function writeDb(db) {
  ensureDb();

  fs.writeFileSync(
    dbPath,
    JSON.stringify(db, null, 2)
  );
}

function sendJson(
  res,
  status,
  payload
) {
  const body = JSON.stringify(payload);

  res.writeHead(status, {
    'Content-Type':
      'application/json; charset=utf-8',

    'Content-Length':
      Buffer.byteLength(body),

    'Access-Control-Allow-Origin':
      '*',

    'Access-Control-Allow-Methods':
      'GET,POST,OPTIONS',

    'Access-Control-Allow-Headers':
      'Content-Type'
  });

  res.end(body);
}

function parseBody(req) {
  return new Promise(
    (resolve, reject) => {
      let data = '';

      req.on('data', chunk => {
        data += chunk;

        if (data.length > 1_000_000) {
          req.destroy();

          reject(
            new Error('Body too large')
          );
        }
      });

      req.on('end', () => {
        if (!data) {
          return resolve({});
        }

        try {
          resolve(JSON.parse(data));
        } catch (error) {
          reject(
            new Error('Invalid JSON')
          );
        }
      });

      req.on('error', reject);
    }
  );
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
    String(value || '').trim()
  );
}

function clean(value) {
  return String(value || '').trim();
}

function validateLead(payload) {
  const name = clean(payload.name);

  const email = clean(
    payload.email
  ).toLowerCase();

  const phone = clean(payload.phone);

  const goal = clean(payload.goal);

  const message = clean(
    payload.message
  );

  if (name.length < 2) {
    return {
      error:
        'Please enter your full name.'
    };
  }

  if (!isEmail(email)) {
    return {
      error:
        'Please enter a valid email address.'
    };
  }

  if (phone.length < 7) {
    return {
      error:
        'Please enter a valid phone number.'
    };
  }

  if (!goal) {
    return {
      error:
        'Please select a fitness goal.'
    };
  }

  return {
    value: {
      name,
      email,
      phone,
      goal,
      message
    }
  };
}

function validateMembership(payload) {
  const name = clean(payload.name);

  const email = clean(
    payload.email
  ).toLowerCase();

  const planId = clean(
    payload.planId
  );

  const selectedPlan = plans.find(
    plan => plan.id === planId
  );

  if (name.length < 2) {
    return {
      error:
        'Please enter your full name.'
    };
  }

  if (!isEmail(email)) {
    return {
      error:
        'Please enter a valid email address.'
    };
  }

  if (!selectedPlan) {
    return {
      error:
        'Please choose a valid membership plan.'
    };
  }

  return {
    value: {
      name,
      email,
      planId,
      planName:
        selectedPlan.name,

      price: selectedPlan.price
    }
  };
}

function serveStatic(req, res) {
  const safeUrl = decodeURIComponent(
    req.url.split('?')[0]
  );

  let requestedPath = safeUrl;

  // HOME PAGE
  if (safeUrl === '/') {
    requestedPath = '/index.html';
  }

  // ADMIN ROUTE
  if (safeUrl === '/admin') {
    requestedPath = '/admin.html';
  }

  const filePath = path.normalize(
    path.join(publicDir, requestedPath)
  );

  if (
    !filePath.startsWith(publicDir)
  ) {
    res.writeHead(403);

    return res.end('Forbidden');
  }

  fs.readFile(
    filePath,
    (err, content) => {
      if (err) {
        res.writeHead(404);

        return res.end('Not Found');
      }

      const ext = path
        .extname(filePath)
        .toLowerCase();

      const contentTypes = {
        '.html':
          'text/html; charset=utf-8',

        '.css':
          'text/css; charset=utf-8',

        '.js':
          'application/javascript; charset=utf-8',

        '.json':
          'application/json; charset=utf-8',

        '.svg': 'image/svg+xml',

        '.png': 'image/png',

        '.jpg': 'image/jpeg',

        '.jpeg': 'image/jpeg'
      };

      res.writeHead(200, {
        'Content-Type':
          contentTypes[ext] ||
          'application/octet-stream'
      });

      res.end(content);
    }
  );
}

const server = http.createServer(
  async (req, res) => {
    const url = new URL(
      req.url,
      `http://${req.headers.host}`
    );

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin':
          '*',

        'Access-Control-Allow-Methods':
          'GET,POST,OPTIONS',

        'Access-Control-Allow-Headers':
          'Content-Type'
      });

      return res.end();
    }

    try {
      // HEALTH
      if (
        url.pathname ===
          '/api/health' &&
        req.method === 'GET'
      ) {
        return sendJson(res, 200, {
          ok: true,
          app: 'FlexForge Gym API',
          timestamp:
            new Date().toISOString()
        });
      }

      // PLANS
      if (
        url.pathname ===
          '/api/plans' &&
        req.method === 'GET'
      ) {
        return sendJson(res, 200, {
          plans
        });
      }

      // CLASSES
      if (
        url.pathname ===
          '/api/classes' &&
        req.method === 'GET'
      ) {
        return sendJson(res, 200, {
          classes
        });
      }

      // TRAINERS
      if (
        url.pathname ===
          '/api/trainers' &&
        req.method === 'GET'
      ) {
        return sendJson(res, 200, {
          trainers
        });
      }

      // CREATE LEAD
      if (
        url.pathname ===
          '/api/leads' &&
        req.method === 'POST'
      ) {
        const body =
          await parseBody(req);

        const result =
          validateLead(body);

        if (result.error) {
          return sendJson(res, 400, {
            error: result.error
          });
        }

        const db = readDb();

        const lead = {
          id: crypto.randomUUID(),
          ...result.value,
          createdAt:
            new Date().toISOString()
        };

        db.leads.unshift(lead);

        writeDb(db);

        return sendJson(res, 201, {
          message:
            'Thanks! Our team will contact you shortly.',

          lead
        });
      }

      // MEMBERSHIP
      if (
        url.pathname ===
          '/api/memberships' &&
        req.method === 'POST'
      ) {
        const body =
          await parseBody(req);

        const result =
          validateMembership(body);

        if (result.error) {
          return sendJson(res, 400, {
            error: result.error
          });
        }

        const db = readDb();

        const membership = {
          id: crypto.randomUUID(),

          ...result.value,

          status: 'pending',

          createdAt:
            new Date().toISOString()
        };

        db.memberships.unshift(
          membership
        );

        writeDb(db);

        return sendJson(res, 201, {
          message: `Your ${membership.planName} membership request has been received.`,

          membership
        });
      }

      // ADMIN LOGIN
      if (
        url.pathname ===
          '/api/admin/login' &&
        req.method === 'POST'
      ) {
        const body =
          await parseBody(req);

        const email = clean(
          body.email
        ).toLowerCase();

        const password = clean(
          body.password
        );

        const ADMIN_EMAIL =
          'admin@flexforge.com';

        const ADMIN_PASSWORD =
          'admin123';

        if (
          email !== ADMIN_EMAIL ||
          password !== ADMIN_PASSWORD
        ) {
          return sendJson(res, 401, {
            error:
              'Invalid admin credentials'
          });
        }

        return sendJson(res, 200, {
          success: true,

          token:
            process.env.ADMIN_TOKEN ||
            'Lakshya02102004',

          admin: {
            email: ADMIN_EMAIL
          }
        });
      }

      // ADMIN SUBMISSIONS
      if (
        url.pathname ===
          '/api/admin/submissions' &&
        req.method === 'GET'
      ) {
        const token =
          url.searchParams.get(
            'token'
          );

        const adminToken =
          process.env.ADMIN_TOKEN ||
          'Lakshya02102004';

        if (token !== adminToken) {
          return sendJson(res, 401, {
            error: 'Unauthorized'
          });
        }

        const db = readDb();

        return sendJson(res, 200, {
          leads: db.leads || [],
          memberships:
            db.memberships || []
        });
      }

      // UNKNOWN API
      if (
        url.pathname.startsWith(
          '/api/'
        )
      ) {
        return sendJson(res, 404, {
          error: 'API route not found'
        });
      }

      // STATIC FILES
      serveStatic(req, res);
    } catch (error) {
      console.error(error);

      sendJson(res, 500, {
        error:
          error.message ||
          'Server error'
      });
    }
  }
);

server.listen(PORT, () => {
  ensureDb();

  console.log(`
FlexForge Gym website running at:
http://localhost:${PORT}

Admin Dashboard:
http://localhost:${PORT}/admin
  `);
});