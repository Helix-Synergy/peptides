const express = require('express');
const router = express.Router();
const requireAdmin = require('../middleware/requireAdmin');
const multer = require('multer');
const path = require('path');
const DynamicService = require('../models/DynamicService');

// Multer config
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'uploads/');
    },
    filename: function (req, file, cb) {
        cb(null, 'service-' + Date.now() + path.extname(file.originalname));
    }
});

const upload = multer({ storage: storage });

// GET all services
router.get('/', async (req, res) => {
    try {
        const services = await DynamicService.find().sort({ createdAt: -1 });
        res.status(200).json({ success: true, data: services });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET a single service by ID
router.get('/:id', async (req, res) => {
    try {
        const service = await DynamicService.findById(req.params.id);
        if (!service) {
            return res.status(404).json({ success: false, message: 'Service not found' });
        }
        res.status(200).json({ success: true, data: service });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST a new service
router.post('/', requireAdmin, upload.single('mediaFile'), async (req, res) => {
    try {
        const { title, summary, detailedContent, mediaType } = req.body;
        
        let mediaUrl = '';
        if (req.file) {
            mediaUrl = req.file.path; // e.g. "uploads\\service-123.pdf"
        }

        const newService = new DynamicService({
            title,
            summary,
            detailedContent,
            mediaType: mediaType || 'none',
            mediaUrl
        });

        await newService.save();
        res.status(201).json({ success: true, data: newService });
    } catch (error) {
        res.status(400).json({ success: false, error: error.message });
    }
});

// DELETE a service
router.delete('/:id', requireAdmin, async (req, res) => {
    try {
        const service = await DynamicService.findByIdAndDelete(req.params.id);
        if (!service) {
            return res.status(404).json({ success: false, message: 'Service not found' });
        }
        res.status(200).json({ success: true, data: {} });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
