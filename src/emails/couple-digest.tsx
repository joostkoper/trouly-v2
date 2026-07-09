import * as React from "react";
import { Html, Head, Preview, Body, Container, Text, Section, Hr, Img, Link } from "@react-email/components";

export type DigestItem = { contributor: string; amount: number; gift?: string | null; method?: string | null; when?: string };
export type CoupleDigestProps = {
  coupleNames?: string;
  periodLabel: string; // e.g., 'Vandaag', 'Deze week'
  items: DigestItem[];
  total: number;
  dashboardUrl?: string;
};

export const subject = ({ periodLabel }: { periodLabel: string }) => `Overzicht bijdragen — ${periodLabel}`;

export default function CoupleDigestEmail({ coupleNames, periodLabel, items, total, dashboardUrl }: CoupleDigestProps) {
  const fmt = (n: number) => `€${n.toFixed(2)}`;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://trouly.nl';
  const baseUrl = /localhost|127\.0\.0\.1/.test(appUrl) ? 'https://trouly.nl' : appUrl;
  const logoUrl = `${baseUrl}/Logo/TROULY-logo-white.png`;
  const dashUrl = dashboardUrl || `${baseUrl}/dashboard`;
  return (
    <Html>
      <Head />
      <Preview>Nieuwe bijdragen — {periodLabel}</Preview>
      <Body style={styles.body}>
        <Section style={styles.header}><Img src={logoUrl} alt="Trouly" width={120} style={{ display: 'block', margin: '0 auto', height: 'auto' }} /></Section>
        <Container style={styles.card}>
          <Text style={styles.headline}>Overzicht — {periodLabel}</Text>
          {coupleNames && <Text style={styles.paragraph}>Hi {coupleNames},</Text>}
          <Text style={styles.paragraph}>Hieronder vinden jullie de recente bijdragen.</Text>
          <Hr style={styles.hr} />
          {items.length === 0 ? (
            <Text style={styles.paragraph}>Geen nieuwe bijdragen in deze periode.</Text>
          ) : (
            <table style={styles.table} cellPadding={0} cellSpacing={0} role="presentation">
              <tbody>
                {items.map((it, idx) => (
                  <tr key={idx}>
                    <td style={styles.tdLabel}>{it.contributor}</td>
                    <td style={styles.tdValue}>{fmt(it.amount)}{it.method ? ` • ${it.method}` : ''}</td>
                  </tr>
                ))}
                <tr>
                  <td style={{ ...styles.tdLabel, fontWeight: 700 }}>Totaal</td>
                  <td style={{ ...styles.tdValue, fontWeight: 700 }}>{fmt(total)}</td>
                </tr>
              </tbody>
            </table>
          )}
          <Link href={dashUrl} style={styles.cta}>Open dashboard</Link>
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
  hr: { margin: '24px 0', border: 0, borderTop: '1px solid #eee' },
  table: { width: '100%', fontSize: 14, marginTop: 8, borderCollapse: 'separate' as const, borderSpacing: 0 },
  tdLabel: { padding: '8px 0', color: '#555', width: '65%' },
  tdValue: { padding: '8px 0', textAlign: 'right' as const, color: '#111' },
  cta: { backgroundColor: '#5E3C44', color: '#fff', padding: '12px 24px', borderRadius: 8, display: 'inline-block', textDecoration: 'none', marginTop: 12 },
  footerText: { textAlign: 'center' as const, color: '#888', marginTop: 24, fontSize: 12 },
  footerLink: { color: '#8b5c35', textDecoration: 'none' },
};
