import * as React from "react";
import { Html, Head, Preview, Body, Container, Text, Section, Img, Link } from "@react-email/components";

export type CoupleActivationConfirmedProps = {
  coupleNames?: string;
  amount?: number; // in euros
  dashboardUrl?: string;
};

export const subject = ({ amount }: { amount?: number }) =>
  `Bevestiging: eenmalige platformbijdrage${typeof amount === 'number' ? ` €${amount.toFixed(2)}` : ''}`;

export default function CoupleActivationConfirmedEmail({ coupleNames, amount = 59, dashboardUrl }: CoupleActivationConfirmedProps) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://trouly.nl';
  const baseUrl = /localhost|127\.0\.0\.1/.test(appUrl) ? 'https://trouly.nl' : appUrl;
  const logoUrl = `${baseUrl}/Logo/TROULY-logo-white.png`;
  const dashUrl = dashboardUrl || `${baseUrl}/dashboard`;

  return (
    <Html>
      <Head />
      <Preview>Activering voltooid — jullie lijst is klaar om te delen</Preview>
      <Body style={styles.body}>
        <Section style={styles.header}><Img src={logoUrl} alt="Trouly" width={120} style={{ display: 'block', margin: '0 auto', height: 'auto' }} /></Section>
        <Container style={styles.card}>
          <Text style={styles.headline}>Activering voltooid{coupleNames ? `, ${coupleNames}` : ''} 🎉</Text>
          <Text style={styles.paragraph}>Bedankt! We hebben jullie eenmalige platformbijdrage van <strong>€{amount.toFixed(2)}</strong> ontvangen. Jullie cadeaulijst is nu volledig geactiveerd.</Text>
          <Text style={styles.subhead}>Wat kunnen jullie nu doen?</Text>
          <Text style={styles.paragraph}><strong>•</strong> Maak jullie lijst openbaar</Text>
          <Text style={styles.paragraph}><strong>•</strong> Deel de link of QR‑code met jullie gasten</Text>
          <Text style={styles.paragraph}><strong>•</strong> Blijf bijdragen beheren en bedankjes versturen in het dashboard</Text>
          <Text style={{ ...styles.paragraph, marginTop: 24 }}>Verder met jullie lijst?</Text>
          <Link href={dashUrl} style={styles.cta}>Ga naar jullie dashboard</Link>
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
  subhead: { fontSize: 16, fontWeight: 700, marginTop: 24, marginBottom: 4 },
  paragraph: { fontSize: 17, lineHeight: 1.6, margin: 0, marginTop: 6 },
  cta: { backgroundColor: '#5E3C44', color: '#fff', padding: '12px 24px', borderRadius: 8, display: 'inline-block', textDecoration: 'none', marginTop: 24 },
  footerText: { textAlign: 'center' as const, color: '#888', marginTop: 24, fontSize: 12 },
  footerLink: { color: '#8b5c35', textDecoration: 'none' },
};

