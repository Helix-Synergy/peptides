const express = require('express');
const router = express.Router();
const Razorpay = require('razorpay');
const crypto = require('crypto');
const { Student, Faculty, WebinarRegistration } = require('../models/FormSchemas');
const requireAdmin = require('../middleware/requireAdmin');

// Initialize Razorpay
const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
});

// 1. Create Order
router.post('/create-order', async (req, res) => {
    try {
        const { amount, currency = 'INR', receipt } = req.body || {};
        const amountValue = Number(amount);
        const maximum = currency === 'USD' ? 10000 : 1000000;
        if (!['INR', 'USD'].includes(currency) ||
            !Number.isFinite(amountValue) || amountValue < 1 || amountValue > maximum) {
            return res.status(400).json({ message: 'Provide a valid INR or USD payment amount within the configured limit' });
        }
        const amountMinor = Math.round(amountValue * 100);
        if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
            return res.status(400).json({ message: 'Invalid payment amount' });
        }

        const options = {
            amount: amountMinor,
            currency,
            ...(typeof receipt === 'string' && receipt.length <= 40 ? { receipt } : {}),
        };

        const order = await razorpay.orders.create(options);

        res.json({
            success: true,
            order
        });
    } catch (error) {
        console.error('Error creating Razorpay order:', error);
        res.status(500).json({ message: 'Something went wrong', error: error.message });
    }
});

// 2. Verify Payment
router.post('/verify-payment', async (req, res) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature, recordId, type } = req.body || {};
        if (!razorpay_order_id || !razorpay_payment_id ||
            typeof razorpay_signature !== 'string' || !process.env.RAZORPAY_KEY_SECRET) {
            return res.status(400).json({ message: 'Missing payment verification details' });
        }

        const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
            .update(razorpay_order_id + '|' + razorpay_payment_id)
            .digest();
        const supplied = Buffer.from(razorpay_signature, 'hex');
        if (supplied.length !== expected.length || !crypto.timingSafeEqual(expected, supplied)) {
            return res.status(400).json({ success: false, message: 'Invalid signature' });
        }

        // Confirm payment capture, amount and currency directly with Razorpay.
        const [order, payment] = await Promise.all([
            razorpay.orders.fetch(razorpay_order_id),
            razorpay.payments.fetch(razorpay_payment_id)
        ]);
        if (payment.order_id !== razorpay_order_id ||
            payment.status !== 'captured' ||
            payment.amount !== order.amount ||
            payment.currency !== order.currency) {
            return res.status(400).json({ success: false, message: 'Payment is not captured or does not match the order' });
        }

        if (recordId) {
            const normalizedType = String(type || '').toLowerCase();
            if (!['student', 'faculty', 'webinar'].includes(normalizedType)) {
                return res.status(400).json({ message: 'A valid registration type is required' });
            }
            const Model = normalizedType === 'faculty' ? Faculty :
                normalizedType === 'webinar' ? WebinarRegistration : Student;

            // Prevent reuse of a captured payment on a different registration.
            const alreadyUsed = await Promise.all([
                Student.exists({ razorpay_payment_id }),
                Faculty.exists({ razorpay_payment_id }),
                WebinarRegistration.exists({ razorpay_payment_id })
            ]);
            if (alreadyUsed.some(Boolean)) {
                return res.status(409).json({ message: 'This payment has already been applied to a registration' });
            }

            const record = await Model.findById(recordId);
            if (!record) return res.status(404).json({ message: 'Registration record not found' });
            if (record.payment_status === 'Paid') {
                return res.status(409).json({ message: 'Registration is already marked as paid' });
            }
            if (record.amount !== undefined && record.amount !== null &&
                Number.isFinite(Number(record.amount)) &&
                Math.round(Number(record.amount) * 100) !== payment.amount) {
                return res.status(400).json({ message: 'Captured amount does not match the registration amount' });
            }
            if (record.razorpay_order_id && record.razorpay_order_id !== razorpay_order_id) {
                return res.status(400).json({ message: 'Payment order does not match the registration' });
            }

            record.payment_status = 'Paid';
            record.razorpay_payment_id = razorpay_payment_id;
            record.razorpay_order_id = razorpay_order_id;
            if (record.amount === undefined || record.amount === null) {
                record.amount = payment.amount / 100;
            }
            await record.save();
        }

        return res.json({
            success: true,
            message: 'Payment verified successfully',
            data: {
                razorpay_order_id,
                razorpay_payment_id,
                amount: payment.amount,
                currency: payment.currency,
                status: payment.status
            }
        });
    } catch (error) {
        console.error('Error verifying payment:', error.message);
        return res.status(500).json({ message: 'Payment verification failed' });
    }
});

const { sendEmail } = require('../utils/emailSender'); // Import email sender
const { paymentReceiptTemplate } = require('../utils/emailTemplates'); // Import receipt template

// ... (existing imports)

// 4. Create Payment Link (Admin initiated)
router.post('/create-payment-link', requireAdmin, async (req, res) => {
    try {
        const { type, formData, amount, source } = req.body || {};
        const normalizedType = String(type || '').toLowerCase();
        const amountValue = Number(amount);
        const email = typeof formData?.email === 'string' ? formData.email.trim().toLowerCase() : '';
        if (!['student', 'faculty'].includes(normalizedType) ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
            !Number.isFinite(amountValue) || amountValue < 1 || amountValue > 1000000) {
            return res.status(400).json({ message: 'Valid type, email and amount are required' });
        }

        const Model = normalizedType === 'student' ? Student : Faculty;

        // 1. Create Record in DB
        const newRecord = new Model({
            ...formData,
            email,
            amount: amountValue,
            payment_status: 'PendingLink',
            source: source || 'Peptides'
        });
        await newRecord.save();

        // 2. Create Razorpay Payment Link
        const linkOptions = {
            amount: Math.round(amountValue * 100),
            currency: "INR",
            accept_partial: false,
            description: `Registration Fee for ${type}`,
            customer: {
                name: `${formData.firstName} ${formData.lastName}`,
                email: formData.email,
                contact: formData.mobile || formData.phone
            },
            notify: {
                sms: true,
                email: true
            },
            reminder_enable: true,
            notes: {
                record_id: newRecord._id.toString(),
                type: type
            },
            callback_url: `${process.env.CLIENT_URL}/payment-success`, // Redirect here after payment
            callback_method: "get"
        };

        const paymentLink = await razorpay.paymentLink.create(linkOptions);

        // 3. Update Record with Link Details
        newRecord.razorpay_order_id = paymentLink.id; // Using order_id field to store link id for simplicity or add new field
        // Actually, let's use a specific field if schema allows, otherwise map to existing.
        // Schema has razorpay_order_id, razorpay_payment_id. 
        // We'll store link ID in razorpay_order_id for now to track unique ref.
        newRecord.paymentLinkId = paymentLink.id; // If we add this to schema it's better, but let's stick to existing or use mixed.
        // The schema doesn't have paymentLinkId. I will add it dynamically or use razorpay_order_id.
        // Let's use razorpay_order_id for the Link ID as it's a unique identifier string.
        newRecord.razorpay_order_id = paymentLink.id;
        newRecord.shortUrl = paymentLink.short_url; // We might need to save this to show in UI. 
        // Schema doesn't have shortUrl. I probably need to update schema or just return it to UI.
        // I will return it to UI. Saving it would require schema update which I can do if strictly needed.
        // Let's try to update the record with whatever fields we have.

        await newRecord.save();

        res.json({
            success: true,
            message: 'Payment Link Generated',
            short_url: paymentLink.short_url,
            paymentLinkId: paymentLink.id
        });

    } catch (error) {
        console.error('Error creating payment link:', error);
        res.status(500).json({ message: 'Failed to create link', error: error.message });
    }
});

// 5. Sync Payment Status (Admin initiated)
router.post('/sync-payment-status', requireAdmin, async (req, res) => {
    try {
        const { paymentLinkId, type } = req.body;

        // If specific ID provided
        if (paymentLinkId) {
            const linkDetails = await razorpay.paymentLink.fetch(paymentLinkId);

            if (linkDetails.status === 'paid') {
                // Update DB
                // We need to find the record. We stored linkId in razorpay_order_id
                // We need to search both collections if type not known, or use type.
                // Find record in either Student or Faculty collection
                let record = null;
                let foundType = type;

                if (type) {
                    const Model = (type === 'student' || type === 'Student') ? Student : Faculty;
                    record = await Model.findOne({ razorpay_order_id: paymentLinkId });
                } else {
                    // Try Student first
                    record = await Student.findOne({ razorpay_order_id: paymentLinkId });
                    foundType = 'student';
                    if (!record) {
                        record = await Faculty.findOne({ razorpay_order_id: paymentLinkId });
                        foundType = 'faculty';
                    }
                }

                if (record && record.payment_status !== 'Paid') {
                    record.payment_status = 'Paid';
                    record.razorpay_payment_id = linkDetails.payments[0]?.payment_id; // Get actual payment ID
                    await record.save();

                    // Send Receipt Email
                    const receiptData = {
                        invoiceNo: `PKP${Date.now().toString().slice(-6)}`,
                        date: new Date().toLocaleDateString('en-IN'),
                        recipientName: `${record.firstName} ${record.lastName}`,
                        recipientAddress: record.address || '', // Assuming address field exists
                        itemDescription: `Registration Fee for ${type}`,
                        amount: record.amount,
                        paymentId: record.razorpay_payment_id
                    };
                    const emailContent = paymentReceiptTemplate(receiptData);

                    await sendEmail(record.email, "Payment Receipt - Peptides Knowledge Park", emailContent);

                    return res.json({ success: true, status: 'paid', message: 'Status updated to Paid' });
                }
            }
            return res.json({ success: true, status: linkDetails.status, message: 'Status synced' });
        }

        // Bulk Sync impl (optional)
        res.json({ success: true, message: 'Sync complete' });

    } catch (error) {
        console.error('Error syncing status:', error);
        res.status(500).json({ message: 'Sync failed', error: error.message });
    }
});

// 3. Get All Payments (For Admin) - Keeping existing logic but ensuring we see PendingLink too
// fetching from Students and Faculty collections where paymentStatus is Paid or exists
router.get('/all', requireAdmin, async (req, res) => {
    try {
        // Fetch Students with payments or links
        const students = await Student.find({
            $or: [
                { razorpay_payment_id: { $exists: true } },
                { payment_status: { $in: ['Paid', 'PendingLink'] } }
            ]
        }).select('firstName lastName email phone amount razorpay_payment_id payment_status createdAt razorpay_order_id');

        // Fetch Faculty with payments or links
        const faculty = await Faculty.find({
            $or: [
                { razorpay_payment_id: { $exists: true } },
                { payment_status: { $in: ['Paid', 'PendingLink'] } }
            ]
        }).select('firstName lastName email phone amount razorpay_payment_id payment_status createdAt razorpay_order_id');

        // Fetch Webinar Registrations
        const webinars = await WebinarRegistration.find({
            $or: [
                { razorpay_payment_id: { $exists: true } },
                { payment_status: { $in: ['Paid', 'PendingLink'] } }
            ]
        }).select('firstName lastName email phone amount razorpay_payment_id payment_status createdAt razorpay_order_id source');

        // Combine and sort
        const payments = [
            ...students.map(s => ({ ...s.toObject(), type: 'student' })), // normalized type lower case
            ...faculty.map(f => ({ ...f.toObject(), type: 'faculty' })),
            ...webinars.map(w => ({ ...w.toObject(), type: 'webinar', source: w.source }))
        ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        res.json({ success: true, payments });
    } catch (error) {
        console.error('Error fetching payments:', error);
        res.status(500).json({ message: 'Error fetching payments', error: error.message });
    }
});
// 6. Razorpay Webhook Endpoint (For Production Automation)
router.post('/webhook', async (req, res) => {
    try {
        const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
        const signature = req.headers['x-razorpay-signature'];
        if (!secret) {
            console.error('RAZORPAY_WEBHOOK_SECRET is not configured');
            return res.status(503).json({ message: 'Webhook verification is not configured' });
        }
        if (!Buffer.isBuffer(req.rawBody) || typeof signature !== 'string') {
            return res.status(400).json({ message: 'Raw webhook body and signature are required' });
        }

        const expected = crypto.createHmac('sha256', secret).update(req.rawBody).digest();
        const supplied = Buffer.from(signature, 'hex');
        if (supplied.length !== expected.length || !crypto.timingSafeEqual(expected, supplied)) {
            return res.status(400).json({ message: 'Invalid webhook signature' });
        }

        const event = req.body?.event;
        const payload = req.body?.payload;
        if (event === 'payment_link.paid') {
            const paymentLink = payload?.payment_link?.entity;
            const linkId = paymentLink?.id;
            const normalizedType = String(paymentLink?.notes?.type || '').toLowerCase();
            if (!linkId || !['student', 'faculty', 'webinar'].includes(normalizedType)) {
                return res.status(200).json({ status: 'ignored', message: 'Unrecognized payment-link metadata' });
            }

            const Model = normalizedType === 'student' ? Student :
                normalizedType === 'faculty' ? Faculty : WebinarRegistration;
            const record = await Model.findOne({ razorpay_order_id: linkId });
            if (!record) {
                console.error('No matching registration for payment link:', linkId);
                return res.status(200).json({ status: 'unmatched' });
            }

            const expectedAmount = Math.round(Number(record.amount) * 100);
            if (!Number.isSafeInteger(expectedAmount) || expectedAmount <= 0 ||
                Number(paymentLink.amount_paid) !== expectedAmount) {
                return res.status(400).json({ message: 'Paid amount does not match the registration amount' });
            }

            if (record.payment_status !== 'Paid') {
                record.payment_status = 'Paid';
                record.razorpay_payment_id = payload?.payment?.entity?.id || record.razorpay_payment_id;
                await record.save();

                const receiptData = {
                    invoiceNo: 'PKP' + Date.now().toString().slice(-6),
                    date: new Date().toLocaleDateString('en-IN'),
                    recipientName: `${record.firstName || ''} ${record.lastName || ''}`.trim(),
                    recipientAddress: record.address || '',
                    itemDescription: `Registration Fee for ${normalizedType}`,
                    amount: record.amount,
                    paymentId: record.razorpay_payment_id || linkId,
                    record
                };
                try {
                    const emailContent = paymentReceiptTemplate(receiptData);
                    await sendEmail(record.email, 'Payment Receipt - Peptides Knowledge Park', emailContent);
                } catch (emailError) {
                    console.error('Receipt email failed:', emailError.message);
                }
            }
        }

        return res.status(200).json({ status: 'ok' });
    } catch (error) {
        console.error('Webhook processing failed:', error.message);
        return res.status(500).json({ message: 'Webhook processing failed' });
    }
});

module.exports = router;
