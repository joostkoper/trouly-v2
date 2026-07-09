import * as React from "react";
import { Html, Head, Preview, Body, Container, Text, Section, Img, Link } from "@react-email/components";

export type CoupleWelcomeProps = {
  coupleNames?: string;
  dashboardUrl?: string;
};

export const subject = ({ coupleNames }: { coupleNames?: string }) => `Welkom bij Trouly${coupleNames ? `, ${coupleNames}` : ''}!`;

export default function CoupleWelcomeEmail({ coupleNames, dashboardUrl }: CoupleWelcomeProps) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://trouly.nl';
  const baseUrl = /localhost|127\.0\.0\.1/.test(appUrl) ? 'https://trouly.nl' : appUrl;
  const logoUrl = `${baseUrl}/Logo/TROULY-logo-white.png`;
  const dashUrl = dashboardUrl || `${baseUrl}/dashboard`;
  return (
    <Html>
      <Head />
      <Preview>Klaar om te beginnen met Trouly</Preview>
      <Body style={styles.body}>
        <Section style={styles.header}><Img src={logoUrl} alt="Trouly" width={120} style={{ display: 'block', margin: '0 auto', height: 'auto' }} /></Section>
        <Container style={styles.card}>
          <Text style={styles.headline}>Welkom bij Trouly{coupleNames ? `, ${coupleNames}` : ''}!</Text>
          <Text style={styles.paragraph}>Wat leuk dat jullie er zijn. Met Trouly maken jullie in een paar minuten een stijlvolle cadeaulijst die voelt als jullie — persoonlijk, mooi en makkelijk te delen.</Text>
          <Text style={styles.subhead}>Zo starten jullie vandaag nog:</Text>
          <Text style={styles.paragraph}><strong>1.</strong> Voeg cadeaus of belevenissen toe</Text>
          <Text style={styles.paragraph}><strong>2.</strong> Koppel jullie betaalmethode via Stripe</Text>
          <Text style={styles.paragraph}>Zo ontvangen jullie bijdragen direct op jullie eigen rekening. Stripe is onze betaalpartner en zorgt dat alles veilig, betrouwbaar en automatisch verloopt.</Text>
          <Text style={styles.paragraph}><strong>3.</strong> Deel jullie lijst met vrienden en familie</Text>
          <Text style={{ ...styles.paragraph, marginTop: 24 }}>Klaar om te beginnen?</Text>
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
