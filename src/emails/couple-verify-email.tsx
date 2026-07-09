import * as React from "react";
import { Html, Head, Preview, Body, Container, Text, Section, Hr, Img, Link } from "@react-email/components";

export type CoupleVerifyEmailProps = {
  coupleNames?: string;
  verifyUrl: string;
};

export const subject = () => `Bevestig je e‑mailadres`;

export default function CoupleVerifyEmail({ coupleNames, verifyUrl }: CoupleVerifyEmailProps) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://trouly.nl';
  const baseUrl = /localhost|127\.0\.0\.1/.test(appUrl) ? 'https://trouly.nl' : appUrl;
  const logoUrl = `${baseUrl}/Logo/TROULY-logo-white.png`;
  return (
    <Html>
      <Head />
      <Preview>Bevestig jullie Trouly‑account</Preview>
      <Body style={styles.body}>
        <Section style={styles.header}><Img src={logoUrl} alt="Trouly" width={120} style={{ display: 'block', margin: '0 auto', height: 'auto' }} /></Section>
        <Container style={styles.card}>
          <Text style={styles.headline}>Bevestig je e‑mailadres</Text>
          {coupleNames && <Text style={styles.paragraph}>Hi {coupleNames},</Text>}
          <Text style={styles.paragraph}>Klik op de knop hieronder om je e‑mail te verifiëren en toegang te krijgen tot jullie dashboard.</Text>
          <Link href={verifyUrl} style={styles.cta}>E‑mailadres bevestigen</Link>
          <Hr style={styles.hr} />
          <Text style={styles.paragraph}>Werkt de knop niet? Kopieer en plak deze link in je browser:</Text>
          <Text style={{ ...styles.paragraph, wordBreak: 'break-all' }}>{verifyUrl}</Text>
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
  paragraph: { fontSize: 17, lineHeight: 1.6, margin: 0, marginTop: 6 },
  hr: { margin: '32px 0', border: 0, borderTop: '1px solid #eee' },
  cta: { backgroundColor: '#5E3C44', color: '#fff', padding: '12px 24px', borderRadius: 8, display: 'inline-block', textDecoration: 'none', marginTop: 24 },
  footerText: { textAlign: 'center' as const, color: '#888', marginTop: 24, fontSize: 12 },
  footerLink: { color: '#8b5c35', textDecoration: 'none' },
};
