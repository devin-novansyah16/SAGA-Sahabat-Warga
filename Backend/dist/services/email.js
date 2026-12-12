"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendSystemEmail = sendSystemEmail;
const nodemailer_1 = __importDefault(require("nodemailer"));
async function sendSystemEmail(input) {
    const host = process.env.SMTP_HOST;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    if (!host || !user || !pass) {
        if (process.env.NODE_ENV === 'production')
            throw new Error('SMTP belum dikonfigurasi.');
        console.info(`\n[EMAIL LOKAL] Untuk: ${input.to}\nSubjek: ${input.subject}\n${input.text}\n`);
        return;
    }
    const port = Number(process.env.SMTP_PORT || 587);
    const transporter = nodemailer_1.default.createTransport({ host, port, secure: process.env.SMTP_SECURE === 'true', auth: { user, pass } });
    await transporter.sendMail({
        from: process.env.EMAIL_FROM || user,
        to: input.to,
        subject: input.subject,
        text: input.text,
        html: input.html,
    });
}
//# sourceMappingURL=email.js.map