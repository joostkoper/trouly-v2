import React from "react";
import { Resend } from "resend";
import ContributionReceivedEmail, { subject } from "@/emails/contribution-received";
import CoupleWelcomeEmail, { subject as coupleWelcomeSubject } from "@/emails/couple-welcome";
import CoupleVerifyEmail, { subject as coupleVerifySubject } from "@/emails/couple-verify-email";
import GuestContributionConfirmationEmail, { subject as guestContributionSubject } from "@/emails/guest-contribution-confirmation";
import GuestPaymentFailedEmail, { subject as guestPaymentFailedSubject } from "@/emails/guest-payment-failed";
import GuestRefundEmail, { subject as guestRefundSubject } from "@/emails/guest-refund";
import CoupleActivationConfirmedEmail, { subject as coupleActivationSubject } from "@/emails/couple-activation-confirmed";

export type SendContributionEmailArgs = {
  to: string | string[];
  coupleNames: string;
  contributorNames: string;
  amount: number;
  paymentMethod: string;
  message?: string;
  fee?: number;
  total?: number;
  giftTitle?: string | null;
  otherContributors?: string | null;
};

export type SendCoupleWelcomeEmailArgs = {
  to: string | string[];
  coupleNames?: string | null;
  dashboardUrl?: string | null;
};

export type SendCoupleVerifyEmailArgs = {
  to: string | string[];
  verifyUrl: string;
  coupleNames?: string | null;
};

export type SendGuestContributionEmailArgs = {
  to: string | string[];
  registryNames?: string | null;
  contributorName?: string | null;
  amount: number;
  paymentMethod: string;
  giftTitle?: string | null;
  giftImageUrl?: string | null;
  message?: string | null;
  receiptUrl?: string | null;
};

export type SendGuestPaymentFailedEmailArgs = {
  to: string | string[];
  registryNames?: string | null;
  contributorName?: string | null;
  amount?: number | null;
  paymentMethod?: string | null;
  retryUrl?: string | null;
};

export type SendGuestRefundEmailArgs = {
  to: string | string[];
  registryNames?: string | null;
  contributorName?: string | null;
  amount: number;
  refundReason?: string | null;
  giftTitle?: string | null;
};

export async function sendContributionReceivedEmail({
  to,
  coupleNames,
  contributorNames,
  amount,
  paymentMethod,
  message,
  fee,
  total,
  giftTitle,
  otherContributors,
}: SendContributionEmailArgs) {
  const isDev = process.env.NODE_ENV !== "production";
  const testRecipient = process.env.RESEND_DEV_TO || "joost@trouly.nl";

  const recipient = isDev ? testRecipient : to;
  // Instantiate Resend client at call time so updated env keys are respected in dev
  const resend = new Resend(process.env.RESEND_API_KEY);

  return resend.emails.send({
    from: "Trouly <no-reply@trouly.nl>",
    to: recipient,
    subject: subject({ contributorNames, amount }),
    react: React.createElement(ContributionReceivedEmail, {
      coupleNames,
      contributorNames,
      amount,
      paymentMethod,
      message,
      fee,
      total,
      giftTitle,
      otherContributors,
    }),
    tags: [{ name: "environment", value: isDev ? "dev" : "prod" }],
  });
}

export async function sendCoupleWelcomeEmail({ to, coupleNames, dashboardUrl }: SendCoupleWelcomeEmailArgs) {
  const isDev = process.env.NODE_ENV !== "production";
  const testRecipient = process.env.RESEND_DEV_TO || "joost@trouly.nl";
  const recipient = isDev ? testRecipient : to;

  const resend = new Resend(process.env.RESEND_API_KEY);

  return resend.emails.send({
    from: "Trouly <no-reply@trouly.nl>",
    to: recipient,
    subject: coupleWelcomeSubject({ coupleNames: coupleNames || undefined }),
    react: React.createElement(CoupleWelcomeEmail, {
      coupleNames: coupleNames || undefined,
      dashboardUrl: dashboardUrl || undefined,
    }),
    tags: [{ name: "environment", value: isDev ? "dev" : "prod" }],
  });
}

export async function sendCoupleVerifyEmail({ to, verifyUrl, coupleNames }: SendCoupleVerifyEmailArgs) {
  const isDev = process.env.NODE_ENV !== "production";
  const testRecipient = process.env.RESEND_DEV_TO || "joost@trouly.nl";
  const recipient = isDev ? testRecipient : to;

  const resend = new Resend(process.env.RESEND_API_KEY);

  return resend.emails.send({
    from: "Trouly <no-reply@trouly.nl>",
    to: recipient,
    subject: coupleVerifySubject(),
    react: React.createElement(CoupleVerifyEmail, {
      coupleNames: coupleNames || undefined,
      verifyUrl,
    }),
    tags: [{ name: "environment", value: isDev ? "dev" : "prod" }],
  });
}

export async function sendGuestContributionConfirmationEmail({
  to,
  registryNames,
  contributorName,
  amount,
  paymentMethod,
  giftTitle,
  giftImageUrl,
  message,
  receiptUrl,
}: SendGuestContributionEmailArgs) {
  const isDev = process.env.NODE_ENV !== "production";
  const testRecipient = process.env.RESEND_DEV_TO || "joost@trouly.nl";
  const recipient = isDev ? testRecipient : to;

  const resend = new Resend(process.env.RESEND_API_KEY);

  return resend.emails.send({
    from: "Trouly <no-reply@trouly.nl>",
    to: recipient,
    subject: guestContributionSubject({ registryNames: registryNames || undefined, amount }),
    react: React.createElement(GuestContributionConfirmationEmail, {
      registryNames: registryNames || undefined,
      contributorName: contributorName || undefined,
      amount,
      paymentMethod,
      giftTitle: giftTitle || undefined,
      giftImageUrl: giftImageUrl || undefined,
      message: message || undefined,
      receiptUrl: receiptUrl || undefined,
    }),
    tags: [{ name: "environment", value: isDev ? "dev" : "prod" }],
  });
}

export async function sendGuestPaymentFailedEmail({
  to,
  registryNames,
  contributorName,
  amount,
  paymentMethod,
  retryUrl,
}: SendGuestPaymentFailedEmailArgs) {
  const isDev = process.env.NODE_ENV !== "production";
  const testRecipient = process.env.RESEND_DEV_TO || "joost@trouly.nl";
  const recipient = isDev ? testRecipient : to;

  const resend = new Resend(process.env.RESEND_API_KEY);

  return resend.emails.send({
    from: "Trouly <no-reply@trouly.nl>",
    to: recipient,
    subject: guestPaymentFailedSubject({ registryNames: registryNames || undefined }),
    react: React.createElement(GuestPaymentFailedEmail, {
      registryNames: registryNames || undefined,
      contributorName: contributorName || undefined,
      amount: typeof amount === 'number' ? amount : undefined,
      paymentMethod: paymentMethod || undefined,
      retryUrl: retryUrl || undefined,
    }),
    tags: [{ name: "environment", value: isDev ? "dev" : "prod" }],
  });
}

export async function sendGuestRefundEmail({
  to,
  registryNames,
  contributorName,
  amount,
  refundReason,
  giftTitle,
}: SendGuestRefundEmailArgs) {
  const isDev = process.env.NODE_ENV !== "production";
  const testRecipient = process.env.RESEND_DEV_TO || "joost@trouly.nl";
  const recipient = isDev ? testRecipient : to;

  const resend = new Resend(process.env.RESEND_API_KEY);

  return resend.emails.send({
    from: "Trouly <no-reply@trouly.nl>",
    to: recipient,
    subject: guestRefundSubject({ amount }),
    react: React.createElement(GuestRefundEmail, {
      registryNames: registryNames || undefined,
      contributorName: contributorName || undefined,
      amount,
      refundReason: refundReason || undefined,
      giftTitle: giftTitle || undefined,
    }),
    tags: [{ name: "environment", value: isDev ? "dev" : "prod" }],
  });
}

type SendCoupleActivationEmailArgs = {
  to: string | string[];
  coupleNames?: string | null;
  amount?: number;
  dashboardUrl?: string | null;
};

export async function sendCoupleActivationConfirmedEmail({ to, coupleNames, amount = 59, dashboardUrl }: SendCoupleActivationEmailArgs) {
  const isDev = process.env.NODE_ENV !== "production";
  const testRecipient = process.env.RESEND_DEV_TO || "joost@trouly.nl";
  const recipient = isDev ? testRecipient : to;

  const resend = new Resend(process.env.RESEND_API_KEY);

  return resend.emails.send({
    from: "Trouly <no-reply@trouly.nl>",
    to: recipient,
    subject: coupleActivationSubject({ amount }),
    react: React.createElement(CoupleActivationConfirmedEmail, {
      coupleNames: coupleNames || undefined,
      amount,
      dashboardUrl: dashboardUrl || undefined,
    }),
    tags: [{ name: "environment", value: isDev ? "dev" : "prod" }],
  });
}
