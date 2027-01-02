import mongoose from 'mongoose';

const ALLOWED_TRANSITIONS = {
  Open: ['Investigating'],
  Investigating: ['Resolved'],
  Resolved: ['Investigating'],
};

const STATUSES = ['Open', 'Investigating', 'Resolved'];
const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];

const incidentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    service: { type: String, required: true, trim: true, maxlength: 100 },
    severity: { type: String, enum: SEVERITIES, required: true },
    description: { type: String, required: true, trim: true },
    status: { type: String, enum: STATUSES, default: 'Open', required: true },
    fixNote: { type: String, trim: true },
    timeline: [{ note: { type: String, required: true }, at: { type: Date, default: Date.now } }],
    resolvedAt: { type: Date },
    guestOwner: { type: mongoose.Schema.Types.ObjectId, ref: 'GuestSession' },
    guestExpiresAt: { type: Date, expires: 0 },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

/**
 * Validate a status transition and business rules.
 * Throws on invalid move or missing fix note when resolving.
 */
incidentSchema.statics.validateTransition = function (currentStatus, newStatus, fixNote) {
  const allowedTargets = ALLOWED_TRANSITIONS[currentStatus];
  if (!allowedTargets || !allowedTargets.includes(newStatus)) {
    const error = new Error(`Invalid status move from ${currentStatus} to ${newStatus}`);
    error.status = 409;
    throw error;
  }
  if (newStatus === 'Resolved' && (!fixNote || !fixNote.trim())) {
    const error = new Error('Resolving requires a fix note');
    error.status = 400;
    throw error;
  }
  return true;
};

/**
 * Return the allowed next statuses for the current instance.
 */
incidentSchema.methods.getAllowedTransitions = function () {
  return ALLOWED_TRANSITIONS[this.status] || [];
};

/**
 * Pre-save hook: log timeline entries on status change, derive resolvedAt,
 * and ignore client-set resolvedAt so it can never be written directly.
 */
incidentSchema.pre('save', async function (next) {
  try {
    if (this.isNew) {
      if (!Array.isArray(this.timeline) || this.timeline.length === 0) {
        this.timeline = [{ note: 'Incident created', at: new Date() }];
      }
    } else {
      const original = await this.constructor.findById(this._id);
      // Never allow clients to set resolvedAt directly; derive server-side.
      if (original && this.isModified('resolvedAt')) {
        this.resolvedAt = original.resolvedAt;
      }
      if (original && original.status !== this.status) {
        if (!Array.isArray(this.timeline)) this.timeline = [];
        this.timeline.push({
          note: `Status changed from ${original.status} to ${this.status}`,
          at: new Date(),
        });
        if (this.status === 'Resolved' && !this.resolvedAt) {
          this.resolvedAt = new Date();
        }
        if (this.status !== 'Resolved') {
          this.resolvedAt = undefined;
        }
      }
    }
    next();
  } catch (err) {
    next(err);
  }
});

export default mongoose.model('Incident', incidentSchema);
