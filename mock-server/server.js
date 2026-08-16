const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));

// In-memory record store for idempotency deduplication & debug
const idempotencyStore = new Map();
const punchesDatabase = [];
const incidentsDatabase = [];

// Seed Data Generator: 2,000 Roster Rows across 8 Days
function generateRosterSeedData() {
  const sites = [
    { name: 'DLF CyberCity Tower A, Gurgaon', lat: 28.495, lng: 77.089, radius: 200, supervisor: 'Vikram Singh (+919811223344)' },
    { name: 'Phoenix Marketcity Mall, Mumbai', lat: 19.086, lng: 72.889, radius: 150, supervisor: 'Rakesh Sharma (+919822334455)' },
    { name: 'Manyata Tech Park Gate 2, Bangalore', lat: 13.045, lng: 77.620, radius: 300, supervisor: 'Anil Deshmukh (+919833445566)' },
    { name: 'Logix Cyber Park Sector 62, Noida', lat: 28.627, lng: 77.373, radius: 250, supervisor: 'Suresh Patel (+919844556677)' },
    { name: 'RMZ Millenia Tech Park, Chennai', lat: 12.964, lng: 80.245, radius: 180, supervisor: 'Karthik Subramanian (+919855667788)' },
  ];

  const roster = [];
  const today = new Date();

  // Generate 2,000 rows spread across today + next 7 days
  let count = 0;
  for (let dayOffset = 0; dayOffset < 8; dayOffset++) {
    const shiftDate = new Date(today);
    shiftDate.setDate(today.getDate() + dayOffset);
    const dateStr = shiftDate.toISOString().split('T')[0];

    for (let i = 0; i < 250; i++) {
      count++;
      const site = sites[i % sites.length];
      const shiftType = (i % 2 === 0) ? 'Day Shift (08:00 - 20:00)' : 'Night Shift (20:00 - 08:00)';
      
      roster.push({
        id: `rst_${dateStr}_${count}`,
        date: dateStr,
        site_id: `site_${(i % sites.length) + 1}`,
        site_name: site.name,
        latitude: site.lat + (Math.random() - 0.5) * 0.005,
        longitude: site.lng + (Math.random() - 0.5) * 0.005,
        radius_meters: site.radius,
        shift_timings: shiftType,
        supervisor_name: site.supervisor,
        guard_id: 'g_101',
        guard_name: 'Rajesh Kumar',
        post_assignment: `Main Gate Checkpoint #${(i % 10) + 1}`
      });
    }
  }
  return roster;
}

const ROSTER_SEED = generateRosterSeedData();

// Seed Checkpoints for QR Patrol
const CHECKPOINTS_SEED = [
  { token: 'QR_CHK_CYBER_01', site_id: 'site_1', name: 'Tower A North Entrance', lat: 28.4952, lng: 77.0891 },
  { token: 'QR_CHK_CYBER_02', site_id: 'site_1', name: 'Basement B2 Security Post', lat: 28.4948, lng: 77.0888 },
  { token: 'QR_CHK_PHOENIX_01', site_id: 'site_2', name: 'West Gate Loading Bay', lat: 19.0861, lng: 72.8892 },
  { token: 'QR_CHK_MANYATA_01', site_id: 'site_3', name: 'Perimeter Fence Alpha', lat: 13.0453, lng: 77.6201 },
];

// Helper latency delay
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// --- API ROUTES ---

// Health Check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', server_time: new Date().toISOString(), seed_rows: ROSTER_SEED.length });
});

// Auth Login
app.post('/api/auth/login', async (req, res) => {
  await delay(200);
  const { phone, otp } = req.body;

  if (otp === '000000') {
    return res.status(422).json({
      error: 'UNPROCESSABLE_ENTITY',
      message: 'Invalid OTP code. Authentication failed.'
    });
  }

  if (otp === '123456') {
    return res.status(200).json({
      accessToken: `access_token_${Date.now()}`,
      refreshToken: `refresh_token_${Date.now()}`,
      expiresIn: 3600,
      user: {
        id: 'g_101',
        name: 'Rajesh Kumar',
        phone: phone || '+919876543210',
        role: 'Guard',
        agency: 'Shramii Security Services India Pvt Ltd'
      }
    });
  }

  return res.status(400).json({ error: 'BAD_REQUEST', message: 'Invalid OTP. Please enter 123456.' });
});

// Silent Token Refresh
app.post('/api/auth/refresh', async (req, res) => {
  await delay(150);
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Missing refresh token' });
  }

  return res.status(200).json({
    accessToken: `access_token_refreshed_${Date.now()}`,
    refreshToken: `refresh_token_refreshed_${Date.now()}`,
    expiresIn: 3600
  });
});

// Roster Read Endpoint (Today + next 7 days, 2,000 rows)
app.get('/api/roster', async (req, res) => {
  await delay(200);
  res.json({
    updated_at: new Date().toISOString(),
    total_count: ROSTER_SEED.length,
    roster: ROSTER_SEED
  });
});

// Attendance Punch Endpoint (Write Path)
app.post('/api/attendance/punch', async (req, res) => {
  await delay(300);
  const idempotencyKey = req.headers['x-idempotency-key'] || req.body.idempotency_key;

  // Handle Idempotency Deduplication
  if (idempotencyKey && idempotencyStore.has(idempotencyKey)) {
    const previousResponse = idempotencyStore.get(idempotencyKey);
    return res.status(200).json({
      ...previousResponse,
      idempotent_replay: true
    });
  }

  // Simulated Failure Modes (for testing backoff & terminal errors)
  if (req.query.simulate === '500') {
    return res.status(500).json({ error: 'SERVER_ERROR', message: 'Simulated 500 Internal Error' });
  }
  if (req.query.simulate === '422') {
    return res.status(422).json({ error: 'VALIDATION_FAILED', message: 'Simulated Terminal 422 Error: Guard deassigned' });
  }

  const { shift_id, type, timestamp, latitude, longitude, accuracy, is_mock, selfie_uri } = req.body;

  const responseData = {
    id: `punch_server_${Date.now()}`,
    shift_id,
    type,
    timestamp,
    status: 'synced',
    server_time: new Date().toISOString(),
    flagged_mock: Boolean(is_mock),
    verified_geofence: true
  };

  if (idempotencyKey) {
    idempotencyStore.set(idempotencyKey, responseData);
  }

  punchesDatabase.push({ ...req.body, ...responseData });

  res.status(200).json(responseData);
});

// Incident Report Endpoint
app.post('/api/incidents', async (req, res) => {
  await delay(250);
  const idempotencyKey = req.headers['x-idempotency-key'] || req.body.idempotency_key;

  if (idempotencyKey && idempotencyStore.has(idempotencyKey)) {
    return res.status(200).json({
      ...idempotencyStore.get(idempotencyKey),
      idempotent_replay: true
    });
  }

  const { id, category, description, severity, timestamp, site_id } = req.body;

  const responseData = {
    id: id || `inc_${Date.now()}`,
    category,
    description,
    severity,
    status: 'synced',
    created_at: new Date().toISOString()
  };

  if (idempotencyKey) {
    idempotencyStore.set(idempotencyKey, responseData);
  }

  incidentsDatabase.push({ ...req.body, ...responseData });

  res.status(200).json(responseData);
});

// Incident Photo Upload Unit of Work Endpoint
app.post('/api/incidents/:id/photo', async (req, res) => {
  await delay(350);
  const incidentId = req.params.id;
  const { photo_index, photo_uri } = req.body;

  res.status(200).json({
    photo_id: `ph_${incidentId}_${photo_index}_${Date.now()}`,
    incident_id: incidentId,
    status: 'synced',
    uploaded_at: new Date().toISOString()
  });
});

// QR Checkpoint Patrol Verification
app.get('/api/checkpoints', async (req, res) => {
  await delay(100);
  res.json({
    checkpoints: CHECKPOINTS_SEED
  });
});

// Debug / Admin metrics
app.get('/api/debug/outbox', (req, res) => {
  res.json({
    punches_synced_count: punchesDatabase.length,
    incidents_synced_count: incidentsDatabase.length,
    idempotency_records: idempotencyStore.size,
    latest_punches: punchesDatabase.slice(-5)
  });
});

app.listen(PORT, () => {
  console.log(`[Shramii Mock Server] Running on http://localhost:${PORT}`);
  console.log(`[Shramii Mock Server] Roster seeded: 2,000 rows generated.`);
});
