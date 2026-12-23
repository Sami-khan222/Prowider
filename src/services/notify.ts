import nodemailer from "nodemailer";
import { LeadAssignment, Notification } from "@/models";
export async function send(filter: object) {
  const list = await Notification.find({ ...filter, status: { $ne: "sent" } }).limit(60).populate("provider enquiry");
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM, NOTIFY_TO } = process.env;
  let sent = 0;
  for (const item of list) {
    // claim first so two retries cannot send the same message
    const n = await Notification.findOneAndUpdate({ _id: item._id, $or: [{ status: { $in: ["pending", "failed"] } }, { status: "sending", updatedAt: { $lt: new Date(Date.now() - 120000) } }] }, { status: "sending", $inc: { attempts: 1 } });
    if (!n) continue;
    let status = "sent", lastError = "";
    try {
      if (!SMTP_HOST || !NOTIFY_TO) throw new Error("SMTP is not configured");
      await nodemailer.createTransport({ host: SMTP_HOST, port: Number(SMTP_PORT) || 587, secure: SMTP_PORT === "465", auth: { user: SMTP_USER, pass: SMTP_PASSWORD }, connectionTimeout: 5000 })
        .sendMail({ from: SMTP_FROM, to: NOTIFY_TO, subject: `New lead for ${item.provider.name}`, text: `${item.enquiry.customerName}, ${item.enquiry.mobileNumber}, ${item.enquiry.city}\n${item.enquiry.description}` });
      sent++;
    } catch (e: any) { status = "failed"; lastError = e.message; }
    await Notification.updateOne({ _id: item._id }, { status, lastError });
    await LeadAssignment.updateOne({ enquiry: item.enquiry._id, provider: item.provider._id }, { notificationStatus: status });
  }
  return { total: list.length, sent };
}
