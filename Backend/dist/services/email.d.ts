type MailInput = {
    to: string;
    subject: string;
    text: string;
    html: string;
};
export declare function sendSystemEmail(input: MailInput): Promise<void>;
export {};
//# sourceMappingURL=email.d.ts.map