require('dotenv').config();

const bcrypt = require('bcryptjs');
const cors = require('cors');
const express = require('express');
const jwt = require('jsonwebtoken');
const { createPool } = require('../../shared/db');
const { requestJson } = require('../../shared/http');
const { publishMessage } = require('../../shared/messaging');
const { requireAuth } = require('./middleware/auth');

const app = express();
const db = createPool('ENROLLMENT');
const port = Number(process.env.ENROLLMENT_PORT || 3001);

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ service: 'enrollment-service', status: 'ok' });
});

app.post('/auth/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { sub: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '2h' }
    );

    return res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (error) {
    return next(error);
  }
});

app.get('/students', async (req, res, next) => {
  try {
    const [students] = await db.query(
      'SELECT id, student_no, first_name, last_name, course, year_level FROM students ORDER BY id'
    );
    return res.json({ data: students });
  } catch (error) {
    return next(error);
  }
});

app.post('/enrollments', requireAuth, async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    const { studentId, term, schoolYear, amount } = req.body;
    if (!studentId || !term || !schoolYear || !amount) {
      return res.status(400).json({ message: 'studentId, term, schoolYear, and amount are required' });
    }

    const [students] = await connection.query('SELECT id FROM students WHERE id = ?', [studentId]);
    if (!students[0]) {
      return res.status(404).json({ message: 'Student not found' });
    }

    await connection.beginTransaction();
    const [result] = await connection.query(
      'INSERT INTO enrollments (student_id, term, school_year, status, sync_status) VALUES (?, ?, ?, ?, ?)',
      [studentId, term, schoolYear, 'PENDING', 'PENDING']
    );

    const enrollmentId = result.insertId;
    await connection.commit();

    let billing = null;
    let syncStatus = 'SYNCED';

    try {
      billing = await requestJson(`${process.env.BILLING_SERVICE_URL}/billing`, {
        method: 'POST',
        headers: { 'x-api-key': process.env.INTERNAL_API_KEY },
        body: JSON.stringify({ enrollmentId, studentId, amount, sourceVersion: 1 })
      });

      await db.query(
        'UPDATE enrollments SET billing_id = ?, status = ?, sync_status = ? WHERE id = ?',
        [billing.data.id, 'ENROLLED', syncStatus, enrollmentId]
      );
    } catch (error) {
      syncStatus = 'BILLING_FAILED';
      await db.query('UPDATE enrollments SET sync_status = ? WHERE id = ?', [syncStatus, enrollmentId]);
    }

    try {
      await publishMessage('ENROLLMENT_CREATED', { enrollmentId, studentId, billing, syncStatus });
    } catch (error) {
      await db.query('UPDATE enrollments SET sync_status = ? WHERE id = ?', ['QUEUE_FAILED', enrollmentId]);
      syncStatus = 'QUEUE_FAILED';
    }

    const [enrollments] = await db.query('SELECT * FROM enrollments WHERE id = ?', [enrollmentId]);
    return res.status(201).json({ data: enrollments[0], billing });
  } catch (error) {
    try {
      await connection.rollback();
    } catch (_) {
      // no active transaction
    }
    return next(error);
  } finally {
    connection.release();
  }
});

app.get('/enrollments/:id', requireAuth, async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM enrollments WHERE id = ?', [req.params.id]);
    if (!rows[0]) {
      return res.status(404).json({ message: 'Enrollment not found' });
    }
    return res.json({ data: rows[0] });
  } catch (error) {
    return next(error);
  }
});

app.put('/enrollments/:id', requireAuth, async (req, res, next) => {
  try {
    const { status, version } = req.body;
    if (!status || !version) {
      return res.status(400).json({ message: 'status and version are required' });
    }

    const [currentRows] = await db.query('SELECT * FROM enrollments WHERE id = ?', [req.params.id]);
    const current = currentRows[0];
    if (!current) {
      return res.status(404).json({ message: 'Enrollment not found' });
    }

    if (Number(version) !== Number(current.version)) {
      return res.status(409).json({
        message: 'Update conflict: enrollment version is stale',
        currentVersion: current.version
      });
    }

    await db.query('UPDATE enrollments SET status = ?, version = version + 1 WHERE id = ?', [status, req.params.id]);
    const [updated] = await db.query('SELECT * FROM enrollments WHERE id = ?', [req.params.id]);
    return res.json({ data: updated[0] });
  } catch (error) {
    return next(error);
  }
});

app.delete('/enrollments/:id', requireAuth, async (req, res, next) => {
  try {
    const [result] = await db.query('DELETE FROM enrollments WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Enrollment not found' });
    }
    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
});

app.use((error, req, res, next) => {
  console.error(error);
  return res.status(error.status || 500).json({ message: error.message || 'Internal server error' });
});

app.listen(port, () => {
  console.log(`Enrollment Service running at http://localhost:${port}`);
});
