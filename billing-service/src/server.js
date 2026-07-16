require('dotenv').config();

const cors = require('cors');
const express = require('express');
const { createPool } = require('../../shared/db');
const { publishMessage } = require('../../shared/messaging');
const { requireApiKey } = require('./middleware/apiKey');

const app = express();
const db = createPool('BILLING');
const port = Number(process.env.BILLING_PORT || 3002);

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ service: 'billing-service', status: 'ok' });
});

app.get('/billing/:studentId', async (req, res, next) => {
  try {
    const [records] = await db.query('SELECT * FROM billing_records WHERE student_id = ? ORDER BY id DESC', [
      req.params.studentId
    ]);
    return res.json({ data: records });
  } catch (error) {
    return next(error);
  }
});

app.post('/billing', requireApiKey, async (req, res, next) => {
  try {
    if (process.env.SIMULATE_BILLING_FAILURE === 'true') {
      return res.status(500).json({ message: 'Simulated billing service failure' });
    }

    const { enrollmentId, studentId, amount, sourceVersion } = req.body;
    if (!enrollmentId || !studentId || !amount) {
      return res.status(400).json({ message: 'enrollmentId, studentId, and amount are required' });
    }

    const [result] = await db.query(
      'INSERT INTO billing_records (enrollment_id, student_id, amount, source_version) VALUES (?, ?, ?, ?)',
      [enrollmentId, studentId, amount, sourceVersion || 1]
    );

    const [records] = await db.query('SELECT * FROM billing_records WHERE id = ?', [result.insertId]);
    return res.status(201).json({ data: records[0] });
  } catch (error) {
    return next(error);
  }
});

app.put('/billing/:id/pay', requireApiKey, async (req, res, next) => {
  try {
    const [result] = await db.query('UPDATE billing_records SET status = ? WHERE id = ?', ['PAID', req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Billing record not found' });
    }

    const [records] = await db.query('SELECT * FROM billing_records WHERE id = ?', [req.params.id]);
    const record = records[0];
    await publishMessage('BILLING_PAID', { billingId: record.id, enrollmentId: record.enrollment_id });
    return res.json({ data: record });
  } catch (error) {
    return next(error);
  }
});

app.delete('/billing/:id', requireApiKey, async (req, res, next) => {
  try {
    const [result] = await db.query('DELETE FROM billing_records WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Billing record not found' });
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
  console.log(`Billing Service running at http://localhost:${port}`);
});
