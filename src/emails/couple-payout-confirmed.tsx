import * as React from "react";
import { Html, Head, Preview, Body, Container, Text, Section, Hr, Img, Link } from "@react-email/components";

export type CouplePayoutConfirmedProps = {
  coupleNames?: string;
  amount: number;
  arrivalEstimate?: string | null;
  periodLabel?: string | null;
};

export const subject = ({ amount }: { amount: number }) => `Uitbetaling bevestigd — €${amount.toFixed(2)}`;

export default function CouplePayoutConfirmedEmail({ coupleNames, amount, arrivalEstimate, periodLabel }: CouplePayoutConfirmedProps) {
  const fmt = (n: number) => `€${n.toFixed(2)}`;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://trouly.nl';
  const baseUrl = /localhost|127\.0\.0\.1/.test(appUrl) ? 'https://trouly.nl' : appUrl;
  const logoUrl = `${baseUrl}/Logo/TROULY-logo-white.png`;
  return (
    <Html>
      <Head />
      <Preview>Uitbetaling onderweg</Preview>
      <Body style={styles.body}>
        <Section style={styles.header}><Img src={logoUrl} alt="Trouly" width={120} style={{ display: 'block', margin: '0 auto', height: 'auto' }} /></Section>
        <Container style={styles.card}>
          <Text style={styles.headline}>Uitbetaling bevestigd</Text>
          {coupleNames && <Text style={styles.paragraph}>Hi {coupleNames},</Text>}
          <Text style={styles.paragraph}>Stripe heeft {fmt(amount)} overgemaakt naar jullie gekoppelde bankrekening{arrivalEstimate ? ` (verwachte bijschrijving: ${arrivalEstimate})` : ''}.</Text>
          {periodLabel && <Text style={styles.paragraph}>Periode: {periodLabel}</Text>}
          <Hr style={styles.hrLarge} />
          <Text style={styles.footerText}><Link href="https://trouly.nl" style={styles.footerLink}>www.trouly.nl</Link></Text>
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
  paragraph: { fontSize: 14, lineHeight: '22px', margin: 0, marginTop: 6 },
  hrLarge: { margin: '32px 0', border: 0, borderTop: '1px solid #eee' },
  footerText: { textAlign: 'center' as const, color: '#888', marginTop: 24, fontSize: 12 },
  footerLink: { color: '#8b5c35', textDecoration: 'none' },
};
