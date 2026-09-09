const mongoose = require('mongoose');

const dynamicServiceSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true
    },
    summary: {
        type: String,
        required: true,
        trim: true
    },
    detailedContent: {
        type: String,
        required: false
    },
    mediaType: {
        type: String,
        enum: ['image', 'video', 'pdf', 'none'],
        default: 'none'
    },
    mediaUrl: {
        type: String,
        default: ''
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('DynamicService', dynamicServiceSchema);
