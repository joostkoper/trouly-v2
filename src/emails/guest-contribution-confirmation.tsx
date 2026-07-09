import * as React from "react";
import { Html, Head, Preview, Body, Container, Text, Section, Hr, Img, Link } from "@react-email/components";

export type GuestContributionConfirmationProps = {
  registryNames?: string; // couple display names
  contributorName?: string; // guest
  amount: number; // euros
  paymentMethod: string; // via iDEAL etc
  giftTitle?: string | null;
  giftImageUrl?: string | null;
  message?: string | null; // message to couple
  receiptUrl?: string | null;
};

export const subject = ({ registryNames, amount }: { registryNames?: string; amount: number }) =>
  `Bevestiging: je bijdrage van €${Number(amount).toFixed(2)} voor ${registryNames || 'het bruidspaar'}`;

export default function GuestContributionConfirmationEmail({
  registryNames,
  contributorName,
  amount,
  paymentMethod,
  giftTitle,
  giftImageUrl,
  message,
  receiptUrl,
}: GuestContributionConfirmationProps) {
  const fmt = (n: number | undefined | null) => `€${Number(n ?? 0).toFixed(2)}`;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://trouly.nl';
  const baseUrl = /localhost|127\.0\.0\.1/.test(appUrl) ? 'https://trouly.nl' : appUrl;
  const logoUrl = `${baseUrl}/Logo/TROULY-logo-white.png`;
  const normalizedGiftUrl = (() => {
    const src = (giftImageUrl || '').trim();
    if (!src) return null;
    if (/^https?:\/\//i.test(src)) return src;
    // Prefix relative paths so email clients can resolve the image
    return `${baseUrl}${src.startsWith('/') ? '' : '/'}${src}`;
  })();

  return (
    <Html>
      <Head />
      <Preview>Bedankt voor je bijdrage van {fmt(amount)} {paymentMethod}</Preview>
      <Body style={styles.body}>
        <Section style={styles.header}>
          <Img src={logoUrl} alt="Trouly" width={120} style={{ display: 'block', margin: '0 auto', height: 'auto' }} />
        </Section>
        <Container style={styles.card}>
          <Text style={styles.headline}>Bedankt voor je bijdrage!</Text>
          <Text style={styles.paragraph}>
            {contributorName ? `${contributorName}, ` : ''}we hebben je bijdrage voor {registryNames || 'het bruidspaar'} ontvangen.
          </Text>
          <Text style={styles.paragraph}>Bijdrage: <strong>{fmt(amount)}</strong> ({paymentMethod})</Text>
          {giftTitle && <Text style={styles.paragraph}>Cadeau: <strong>{giftTitle}</strong></Text>}

          {normalizedGiftUrl && (
            <div style={{ marginTop: 12 }}>
              <Img src={normalizedGiftUrl} alt={giftTitle || 'Cadeau'} width={560} height={320} style={{ width: '100%', height: 'auto', borderRadius: 12, objectFit: 'cover' }} />
            </div>
          )}

          {message && (
            <>
              <Hr style={styles.hr} />
              <Text style={styles.subhead}>Jouw boodschap</Text>
              <Text style={styles.quote}>&quot;{message}&quot;</Text>
            </>
          )}

          <Hr style={styles.hrLarge} />
          <Text style={styles.subhead}>Wat nu?</Text>
          <Text style={styles.paragraph}>
            Je bijdrage is succesvol verwerkt. Het koppel ontvangt direct bericht en ziet dit ook terug in hun Trouly‑dashboard.
          </Text>
          {receiptUrl && (
            <Link href={receiptUrl} style={styles.cta}>Bekijk betaalbewijs</Link>
          )}

          <Text style={styles.footerText}>
            <Link href="https://trouly.nl" style={styles.footerLink}>www.trouly.nl</Link>
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

const styles: Record<string, React.CSSProperties> = {
  body: { backgroundColor: '#f8f7f5', fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif", color: '#111', margin: 0, padding: 0 },
  header: { backgroundColor: '#5E3C44', padding: '20px 0', textAlign: 'center' as const },
  card: { backgroundColor: '#ffffff', padding: 32, borderRadius: 12, marginTop: 32, marginBottom: 48 },
  headline: { fontSize: 20, fontWeight: 700, margin: 0, marginBottom: 12 },
  subhead: { fontSize: 16, fontWeight: 700, marginTop: 0, marginBottom: 4 },
  paragraph: { fontSize: 14, lineHeight: '22px', margin: 0, marginTop: 6 },
  quote: { fontSize: 14, lineHeight: '22px', fontStyle: 'italic', color: '#333' },
  hr: { margin: '24px 0', border: 0, borderTop: '1px solid #eee' },
  hrLarge: { margin: '32px 0', border: 0, borderTop: '1px solid #eee' },
  cta: { backgroundColor: '#5E3C44', color: '#fff', padding: '12px 24px', borderRadius: 8, display: 'inline-block', textDecoration: 'none', marginTop: 12 },
  footerText: { textAlign: 'center' as const, color: '#888', marginTop: 24, fontSize: 12 },
  footerLink: { color: '#8b5c35', textDecoration: 'none' },
};
