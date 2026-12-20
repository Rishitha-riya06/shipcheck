const mongoose = require('mongoose');

// Sub-schema describing a single security or reliability issue found in a Dockerfile
const findingSchema = new mongoose.Schema(
  {
    ruleId: {
      type: String,
      required: true,
      trim: true,
    },
    severity: {
      type: String,
      required: true,
      enum: ['High', 'Medium', 'Low'],
    },
    line: {
      type: Number,
      required: true,
      min: 1,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    explanation: {
      type: String,
      required: true,
      trim: true,
    },
    fix: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { _id: false } // Findings are embedded inside a scan and do not need their own MongoDB _id
);

const scanSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    dockerfile: {
      type: String,
      required: true,
      maxlength: [20000, 'Dockerfile must be at most 20000 characters'],
    },
    score: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    status: {
      type: String,
      required: true,
      enum: ['Ready', 'Needs work', 'Fix before shipping'],
    },
    findings: {
      type: [findingSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Scan', scanSchema);