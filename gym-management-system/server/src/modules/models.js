const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  emailNormalized: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['owner', 'manager', 'receptionist', 'trainer', 'member'], required: true },
  accountStatus: { type: String, enum: ['active', 'suspended', 'blocked'], default: 'active' },
  emailVerifiedAt: Date,
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch' },
}, { timestamps: true });

const staffProfileSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: true },
  displayName: { type: String, required: true, trim: true },
  phone: { type: String, trim: true },
  assignedMemberIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Member' }],
}, { timestamps: true });

const sessionSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { timestamps: true });

const emailTokenSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  purpose: { type: String, enum: ['verify-email', 'reset-password', 'account-invite'], required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { timestamps: true });

const notificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch' },
  type: { type: String, required: true },
  title: { type: String, required: true },
  body: { type: String, required: true },
  dedupeKey: { type: String },
  readAt: Date,
  emailStatus: { type: String, enum: ['not_requested', 'pending', 'sent', 'failed'], default: 'not_requested' },
}, { timestamps: true });
notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, dedupeKey: 1 }, { unique: true, sparse: true });

const announcementSchema = new mongoose.Schema({
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: true },
  title: { type: String, required: true, trim: true },
  body: { type: String, required: true, trim: true },
  startsAt: { type: Date, default: Date.now },
  endsAt: Date,
  active: { type: Boolean, default: true },
  createdByUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

const memberSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  memberNumber: { type: String, required: true, unique: true },
  firstName: { type: String, required: true, trim: true },
  lastName: { type: String, required: true, trim: true },
  phone: { type: String, trim: true },
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: true },
  status: { type: String, enum: ['active', 'suspended', 'blocked'], default: 'active' },
}, { timestamps: true });

const planSchema = new mongoose.Schema({
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: true },
  name: { type: String, required: true, trim: true },
  type: { type: String, enum: ['daily', 'monthly', 'quarterly', 'annual', 'lifetime', 'custom'], required: true },
  priceMinor: { type: Number, required: true, min: 0 },
  currency: { type: String, default: 'PHP' },
  durationDays: { type: Number, min: 1 },
  benefits: [String],
  restrictions: [String],
  accessRules: { type: mongoose.Schema.Types.Mixed, default: {} },
  renewalPolicy: { type: String, default: 'manual' },
  isEnabled: { type: Boolean, default: true },
}, { timestamps: true });

planSchema.pre('validate', function validatePlan() {
  if (this.type !== 'lifetime' && (!this.durationDays || this.durationDays < 1)) {
    throw new Error('durationDays is required for non-lifetime plans');
  }
});

const membershipSchema = new mongoose.Schema({
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: true },
  memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
  planId: { type: mongoose.Schema.Types.ObjectId, ref: 'MembershipPlan', required: true },
  planSnapshot: { type: mongoose.Schema.Types.Mixed, required: true },
  status: { type: String, enum: ['pending', 'active', 'expired', 'suspended', 'cancelled'], default: 'pending' },
  startsAt: Date,
  expiresAt: Date,
  activatedAt: Date,
  suspendedAt: Date,
  endedAt: Date,
}, { timestamps: true });

membershipSchema.index({ memberId: 1, status: 1 });
membershipSchema.index({ branchId: 1, status: 1, expiresAt: 1 });

const paymentSchema = new mongoose.Schema({
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: true },
  memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
  membershipId: { type: mongoose.Schema.Types.ObjectId, ref: 'Membership' },
  provider: { type: String, enum: ['cash', 'xendit', 'maya', 'manual'], default: 'cash' },
  providerReference: { type: String, sparse: true },
  paymentMethod: { type: String, enum: ['cash', 'xendit', 'gcash', 'maya', 'card', 'bank_transfer'], required: true },
  amountMinor: { type: Number, required: true, min: 1 },
  currency: { type: String, default: 'PHP' },
  status: { type: String, enum: ['pending', 'verified', 'refund_pending', 'failed', 'cancelled', 'refunded'], default: 'pending' },
  idempotencyKey: { type: String, required: true },
  checkoutUrl: String,
  checkoutExpiresAt: Date,
  providerPaymentReference: String,
  verifiedAt: Date,
  receivedByUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

paymentSchema.index({ provider: 1, providerReference: 1 }, { unique: true, sparse: true });
paymentSchema.index({ idempotencyKey: 1 }, { unique: true });

const paymentEventSchema = new mongoose.Schema({
  provider: { type: String, required: true },
  eventId: { type: String, required: true },
  paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },
  payloadHash: { type: String, required: true },
  status: { type: String, enum: ['received', 'processed', 'rejected'], default: 'received' },
  processedAt: Date,
}, { timestamps: true });
paymentEventSchema.index({ provider: 1, eventId: 1 }, { unique: true });

const refundSchema = new mongoose.Schema({
  paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', required: true },
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: true },
  amountMinor: { type: Number, required: true, min: 1 },
  reason: { type: String, required: true },
  status: { type: String, enum: ['requested', 'issued', 'rejected'], default: 'requested' },
  requestedByUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  resolvedByUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  resolvedAt: Date,
}, { timestamps: true });

const receiptSchema = new mongoose.Schema({
  paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', required: true, unique: true },
  receiptNumber: { type: String, required: true, unique: true },
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: true },
  memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
  amountMinor: { type: Number, required: true },
  currency: { type: String, required: true },
  issuedAt: { type: Date, required: true },
}, { timestamps: true });

const attendanceSchema = new mongoose.Schema({
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: true },
  memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
  membershipId: { type: mongoose.Schema.Types.ObjectId, ref: 'Membership', required: true },
  checkedInAt: { type: Date, required: true },
  checkedOutAt: Date,
  source: { type: String, enum: ['qr', 'manual'], required: true },
  recordedByUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  status: { type: String, enum: ['active', 'completed'], default: 'active' },
}, { timestamps: true });

attendanceSchema.index(
  { memberId: 1, branchId: 1 },
  { unique: true, partialFilterExpression: { status: 'active' } },
);

const qrTokenUseSchema = new mongoose.Schema({
  jti: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { timestamps: true });

const auditSchema = new mongoose.Schema({
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch' },
  actorUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  actorRole: { type: String, required: true },
  action: { type: String, required: true },
  resourceType: { type: String, required: true },
  resourceId: { type: mongoose.Schema.Types.Mixed },
  reason: String,
  before: mongoose.Schema.Types.Mixed,
  after: mongoose.Schema.Types.Mixed,
  requestId: String,
}, { timestamps: true });

const branchSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  timezone: { type: String, default: 'Asia/Manila' },
  currency: { type: String, default: 'PHP' },
}, { timestamps: true });

module.exports = {
  Branch: mongoose.models.Branch || mongoose.model('Branch', branchSchema),
  User: mongoose.models.User || mongoose.model('User', userSchema),
  Session: mongoose.models.Session || mongoose.model('Session', sessionSchema),
  EmailToken: mongoose.models.EmailToken || mongoose.model('EmailToken', emailTokenSchema),
  Notification: mongoose.models.Notification || mongoose.model('Notification', notificationSchema),
  Announcement: mongoose.models.Announcement || mongoose.model('Announcement', announcementSchema),
  Member: mongoose.models.Member || mongoose.model('Member', memberSchema),
  StaffProfile: mongoose.models.StaffProfile || mongoose.model('StaffProfile', staffProfileSchema),
  MembershipPlan: mongoose.models.MembershipPlan || mongoose.model('MembershipPlan', planSchema),
  Membership: mongoose.models.Membership || mongoose.model('Membership', membershipSchema),
  Payment: mongoose.models.Payment || mongoose.model('Payment', paymentSchema),
  PaymentEvent: mongoose.models.PaymentEvent || mongoose.model('PaymentEvent', paymentEventSchema),
  Refund: mongoose.models.Refund || mongoose.model('Refund', refundSchema),
  Receipt: mongoose.models.Receipt || mongoose.model('Receipt', receiptSchema),
  Attendance: mongoose.models.Attendance || mongoose.model('Attendance', attendanceSchema),
  QRTokenUse: mongoose.models.QRTokenUse || mongoose.model('QRTokenUse', qrTokenUseSchema),
  AuditLog: mongoose.models.AuditLog || mongoose.model('AuditLog', auditSchema),
};
