const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');

const Payment = require('../models/payment');
const Parkingsession = require('../models/parking_session');
const Car = require('../models/car');
const { requireAuth, requireOwnQr } = require('../middleware/auth');

// A driver may only see or pay sessions that belong to their own car.
async function ownsSession(user, session) {
  if (user.role === 'admin') return true;
  const car = await Car.findOne({ qrId: user.qrId }).select('_id').lean();
  return !!car && String(session.car) === String(car._id);
}

function extractSessionId(req) {
  const body = req.body || {};
  const candidates = [
    body.sessionId,
    body.session_id,
    body.session,
    (body.session && (body.session.id || body.session._id)),
    body.payment && body.payment.sessionId,
    body.payment && body.payment.session_id,
    body.data && body.data.sessionId,
    body.data && body.data.session_id,
    req.query.sessionId,
    req.query.session_id,
    req.headers['x-session-id'],
    req.params && req.params.id,
  ];

  for (const c of candidates) {
    if (!c) continue;
    if (typeof c === 'string' && c.trim()) return c.trim();
    if (typeof c === 'object' && (c._id || c.id)) return (c._id || c.id).toString();
  }
  return null;
}

router.get('/sessions/:id', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    if (!id) return res.status(400).json({ error: 'Missing id' });

    let session = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      session = await Parkingsession.findById(id).lean();
    }
    if (!session) {
      session = await Parkingsession.findOne({ $or: [{ qr_id: id }, { qrId: id }, { customId: id }] }).lean();
    }
    if (!session) return res.status(404).json({ error: 'Session not found' });
    if (!(await ownsSession(req.user, session))) return res.status(403).json({ error: 'Not allowed.' });

    session.fee = session.fee ?? (session.metadata && session.metadata.fee) ?? 0;
    return res.json(session);
  } catch (err) {
    console.error('GET /sessions/:id error', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

router.post('/payments', requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const rawSessionId = extractSessionId(req);
    const amount = (typeof body.amount !== 'undefined') ? Number(body.amount) : null;

    if (!rawSessionId) {
      return res.status(400).json({
        error: 'session_id (or sessionId) is required but was not provided. Checked body, query, headers.',
        checkedExample: ['sessionId','session_id','session','payment.sessionId','x-session-id','query.sessionId']
      });
    }

    if (amount === null || Number.isNaN(amount)) {
      return res.status(400).json({ error: 'amount is required and must be a number' });
    }

    let session = null;
    if (mongoose.Types.ObjectId.isValid(rawSessionId)) {
      session = await Parkingsession.findById(rawSessionId);
    }
    if (!session) {
      session = await Parkingsession.findOne({
        $or: [
          { qr_id: rawSessionId },
          { qrId: rawSessionId },
          { customId: rawSessionId },
          { id: rawSessionId }
        ]
      });
    }

    if (!session) {
      return res.status(404).json({ error: 'Session not found for provided id', provided: rawSessionId });
    }

    if (!(await ownsSession(req.user, session))) {
      return res.status(403).json({ error: 'Not allowed.' });
    }

    if (session.paid) {
      return res.status(409).json({ error: 'Session already paid' });
    }

    const paymentDoc = new Payment({
      sessionId: session._id.toString(),
      session_id: session._id.toString(),
      qrId: session.qr_id || session.qrId || null,
      amount: Number(amount),
      method: body.method || 'card-mock',
      card_last4: String(body.cardLast4 || '').replace(/\D/g, '').slice(-4) || null,
      metadata: {
        cardName: body.metadata && body.metadata.cardName ? String(body.metadata.cardName).slice(0, 80) : undefined,
        cardLast4: String(body.cardLast4 || '').replace(/\D/g, '').slice(-4) || undefined,
      },
      createdAt: new Date()
    });

    const saved = await paymentDoc.save();

    try {
      session.paid = true;
      session.status = 'Paid';
      session.paidAt = new Date();
      session.paymentId = saved._id;
      await session.save();
    } catch (sessErr) {
      console.warn('Payment saved but failed to update session:', sessErr);
    }

    return res.status(201).json({ payment: saved });
  } catch (err) {
    console.error('POST /payments error', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// Payments for the logged-in driver's own car.
router.get('/payments/by-qr/:qrId', requireOwnQr(), async (req, res) => {
  try {
    const car = await Car.findOne({ qrId: req.params.qrId }).select('_id').lean();
    if (!car) return res.json({ payments: [] });
    const sessions = await Parkingsession.find({ car: car._id }).select('_id').lean();
    const payments = await Payment.find({ session_id: { $in: sessions.map((s) => s._id) } })
      .sort({ created_at: -1 })
      .lean();
    return res.json({
      payments: payments.map((p) => ({ ...p, sessionId: String(p.session_id), createdAt: p.created_at })),
    });
  } catch (err) {
    console.error('GET /payments/by-qr', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;