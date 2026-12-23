import mongoose, { Schema, model, models, Model } from "mongoose";
const ref = (r: string) => ({ type: Schema.Types.ObjectId, ref: r, required: true });
function make(name: string, def: object, index?: Record<string, 1>): Model<any> {
  if (models[name]) return models[name];
  const s = new Schema(def as any, { timestamps: true });
  if (index) s.index(index, { unique: true });
  return model<any>(name, s);
}
export const Service = make("Service", { name: { type: String, required: true, unique: true }, description: String, isActive: { type: Boolean, default: true } });
export const Provider = make("Provider", { name: { type: String, required: true, unique: true }, services: [ref("Service")], monthlyQuota: { type: Number, default: 10 }, monthlyLeadCount: { type: Number, default: 0, min: 0 }, quotaMonth: String, isActive: { type: Boolean, default: true } });
export const Enquiry = make("Enquiry", { customerName: { type: String, required: true }, mobileNumber: { type: String, required: true }, city: { type: String, required: true }, service: ref("Service"), description: { type: String, required: true }, allocationStatus: { type: String, enum: ["pending", "allocated"], default: "pending" }, allocationFailureReason: String }, { mobileNumber: 1, service: 1 });
export const LeadAssignment = make("LeadAssignment", { enquiry: ref("Enquiry"), provider: ref("Provider"), assignedAt: { type: Date, default: Date.now }, notificationStatus: { type: String, default: "pending" } }, { enquiry: 1, provider: 1 });
export const AllocationCounter = make("AllocationCounter", { service: ref("Service"), rotationIndex: { type: Number, default: 0 }, version: { type: Number, default: 0 } }, { service: 1 });
export default mongoose;

const str = { type: String, required: true };
export const Payment = make("Payment", { provider: ref("Provider"), amount: Number, currency: String, status: { type: String, enum: ["pending", "success", "failed"], default: "pending" }, externalPaymentId: str }, { externalPaymentId: 1 });
export const PaymentEvent = make("PaymentEvent", { eventId: str, payment: { type: Schema.Types.ObjectId, ref: "Payment" }, eventType: String, signatureValid: Boolean, processingStatus: String, bodyHash: String, processedAt: Date, errorMessage: String }, { eventId: 1 });
export const Subscription = make("Subscription", { provider: ref("Provider"), payment: ref("Payment"), status: { type: String, default: "pending" }, monthlyQuota: Number, startedAt: Date, expiresAt: Date }, { payment: 1 });
export const Notification = make("Notification", { enquiry: ref("Enquiry"), provider: ref("Provider"), status: { type: String, default: "pending" }, attempts: { type: Number, default: 0 }, lastError: String }, { enquiry: 1, provider: 1 });
