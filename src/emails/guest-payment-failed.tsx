import * as React from "react";
import { Html, Head, Preview, Body, Container, Text, Section, Hr, Img, Link } from "@react-email/components";

export type GuestPaymentFailedProps = {
  registryNames?: string;
  contributorName?: string;
  amount?: number;
  paymentMethod?: string;
  retryUrl?: string | null;
};

export const subject = ({ registryNames }: { registryNames?: string }) => `Betaling niet gelukt voor ${registryNames || 'cadeau'}`;

export default function GuestPaymentFailedEmail({ registryNames, contributorName, amount, paymentMethod, retryUrl }: GuestPaymentFailedProps) {
  const fmt = (n?: number) => (typeof n === 'number' ? `€${n.toFixed(2)}` : '');
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://trouly.nl';
  const baseUrl = /localhost|127\.0\.0\.1/.test(appUrl) ? 'https://trouly.nl' : appUrl;
  const logoUrl = `${baseUrl}/Logo/TROULY-logo-white.png`;
  return (
    <Html>
      <Head />
      <Preview>Helaas, de betaling is niet gelukt</Preview>
      <Body style={styles.body}>
        <Section style={styles.header}><Img src={logoUrl} alt="Trouly" width={120} style={{ display: 'block', margin: '0 auto', height: 'auto' }} /></Section>
        <Container style={styles.card}>
          <Text style={styles.headline}>Betaling niet gelukt</Text>
          <Text style={styles.paragraph}>{contributorName ? `${contributorName}, ` : ''}het lijkt erop dat je betaling voor {registryNames || 'het bruidspaar'} niet is gelukt.</Text>
          {(typeof amount === 'number' || paymentMethod) && (
            <Text style={styles.paragraph}>
              Bedrag: {typeof amount === 'number' ? fmt(amount) : ''}{paymentMethod ? ` (via ${paymentMethod})` : ''}
            </Text>
          )}
          <Text style={styles.paragraph}>Soms wordt een betaling onderbroken of geweigerd door de bank — niets om je zorgen over te maken.</Text>
          <Text style={styles.paragraph}>Je kunt het eenvoudig opnieuw proberen via de knop hieronder.</Text>
          {retryUrl && <Link href={retryUrl} style={styles.cta}>Betaling opnieuw proberen</Link>}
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
  cta: { backgroundColor: '#5E3C44', color: '#fff', padding: '12px 24px', borderRadius: 8, display: 'inline-block', textDecoration: 'none', marginTop: 12 },
  footerText: { textAlign: 'center' as const, color: '#888', marginTop: 24, fontSize: 12 },
  footerLink: { color: '#8b5c35', textDecoration: 'none' },
};
