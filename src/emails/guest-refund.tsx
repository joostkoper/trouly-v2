import * as React from "react";
import { Html, Head, Preview, Body, Container, Text, Section, Hr, Img, Link } from "@react-email/components";

export type GuestRefundProps = {
  registryNames?: string;
  contributorName?: string;
  amount: number;
  refundReason?: string | null;
  giftTitle?: string | null;
};

export const subject = ({ amount }: { amount: number }) => `Terugbetaling bevestigd: €${amount.toFixed(2)}`;

export default function GuestRefundEmail({ registryNames, contributorName, amount, refundReason, giftTitle }: GuestRefundProps) {
  const fmt = (n?: number) => `€${Number(n || 0).toFixed(2)}`;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://trouly.nl';
  const baseUrl = /localhost|127\.0\.0\.1/.test(appUrl) ? 'https://trouly.nl' : appUrl;
  const logoUrl = `${baseUrl}/Logo/TROULY-logo-white.png`;
  return (
    <Html>
      <Head />
      <Preview>Terugbetaling bevestigd</Preview>
      <Body style={styles.body}>
        <Section style={styles.header}><Img src={logoUrl} alt="Trouly" width={120} style={{ display: 'block', margin: '0 auto', height: 'auto' }} /></Section>
        <Container style={styles.card}>
          <Text style={styles.headline}>Terugbetaling bevestigd</Text>
          <Text style={styles.paragraph}>{contributorName ? `${contributorName}, ` : ''}je bijdrage voor {registryNames || 'het bruidspaar'} is teruggestort.</Text>
          <Text style={styles.paragraph}>Bedrag: {fmt(amount)}{giftTitle ? ` • Cadeau: ${giftTitle}` : ''}</Text>
          {refundReason && (
            <>
              <Text style={styles.subhead}>Reden van terugbetaling</Text>
              <Text style={styles.paragraph}>{refundReason}</Text>
            </>
          )}
          <Hr style={styles.hrLarge} />
          <Text style={styles.paragraph}>Het bedrag wordt binnen 3–5 werkdagen zichtbaar op je rekening.</Text>
          <Text style={styles.paragraph}>Je hoeft verder niets te doen — we laten het weten zodra de verwerking helemaal is afgerond.</Text>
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
  paragraph: { fontSize: 14, lineHeight: '22px', margin: 0, marginTop: 6 },
  hrLarge: { margin: '32px 0', border: 0, borderTop: '1px solid #eee' },
  footerText: { textAlign: 'center' as const, color: '#888', marginTop: 24, fontSize: 12 },
  footerLink: { color: '#8b5c35', textDecoration: 'none' },
};
