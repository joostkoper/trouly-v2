import * as React from "react";
import {
  Html,
  Head,
  Preview,
  Body,
  Container,
  Text,
  Section,
  Hr,
  Img,
  Link,
} from "@react-email/components";

export type ContributionReceivedProps = {
  coupleNames: string;
  contributorNames: string;
  amount: number; // euros
  paymentMethod: string; // e.g. "via Stripe", "via Bank Transfer (NL)"
  message?: string;
  fee?: number; // euros
  total?: number; // euros
  giftTitle?: string | null;
  otherContributors?: string | null;
};

export const subject = ({ contributorNames, amount }: { contributorNames: string; amount: number }) =>
  `${contributorNames} heeft €${Number(amount).toFixed(2)} bijgedragen via Trouly`;

export default function ContributionReceivedEmail({
  coupleNames,
  contributorNames,
  amount,
  paymentMethod,
  message,
  fee = 0,
  total = amount,
  giftTitle,
  otherContributors,
}: ContributionReceivedProps) {
  const fmt = (n: number | undefined | null) => `€${Number(n ?? 0).toFixed(2)}`;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://trouly.nl';
  const baseUrl = /localhost|127\.0\.0\.1/.test(appUrl) ? 'https://trouly.nl' : appUrl;
  const logoUrl = `${baseUrl}/Logo/TROULY-logo-white.png`;

  return (
    <Html>
      <Head />
      <Preview>
        {fmt(amount)} ontvangen via {paymentMethod}
      </Preview>
      <Body style={styles.body}>
        {/* Header */}
        <Section style={styles.header}>
          <Img
            src={logoUrl}
            alt="Trouly"
            width={120}
            style={{ display: 'block', margin: '0 auto', height: 'auto' }}
          />
        </Section>

        {/* Main content */}
        <Container style={styles.card}>
          <Text style={styles.headline}>{fmt(amount)} ontvangen</Text>

          <Text style={styles.paragraph}>
            Gefeliciteerd {coupleNames}! Jullie hebben een bijdrage van <strong>{fmt(amount)}</strong> ontvangen van {contributorNames} ({paymentMethod}).
          </Text>

          <Text style={styles.paragraph}>
            Deze bijdrage brengt jullie weer een stap dichter bij een onvergetelijke ervaring samen.
          </Text>

          {message ? (
            <>
              <Hr style={styles.hr} />
              <Text style={styles.quote}>
                &quot;{message}&quot;
              </Text>
              <Text style={{ ...styles.paragraph, marginTop: -8 }}>— {contributorNames}</Text>
            </>
          ) : null}

          <Hr style={styles.hrLarge} />

          <Text style={styles.subhead}>Waar vind ik deze bijdrage?</Text>
          <Text style={styles.paragraph}>
            De bijdrage is direct via Stripe op jullie gekoppelde bankrekening gezet. In sommige gevallen kan het één of twee werkdagen duren voordat het zichtbaar is op jullie rekeningoverzicht.
          </Text>
          <Text style={styles.paragraph}>
            Alle ontvangen bijdragen blijven ook terug te vinden in jullie Trouly‑dashboard onder Ontvangen bijdragen.
          </Text>

          <Hr style={styles.hrLarge} />

          <Text style={styles.subhead}>Overzicht</Text>
          <table style={styles.table} cellPadding={0} cellSpacing={0} role="presentation">
            <tbody>
              {giftTitle ? (
                <tr>
                  <td style={styles.tdLabel}>Cadeau</td>
                  <td style={styles.tdValue}>{giftTitle}</td>
                </tr>
              ) : null}
              <tr>
                <td style={styles.tdLabel}>Bijdrager</td>
                <td style={styles.tdValue}>{contributorNames}</td>
              </tr>
              {otherContributors ? (
                <tr>
                  <td style={styles.tdLabel}>Andere bijdragers (optioneel)</td>
                  <td style={styles.tdValue}>{otherContributors}</td>
                </tr>
              ) : null}
              <tr>
                <td style={styles.tdLabel}>Betaalmethode</td>
                <td style={styles.tdValue}>{paymentMethod}</td>
              </tr>
              <tr>
                <td style={styles.tdLabel}>Bijdrage</td>
                <td style={styles.tdValue}>{fmt(amount)}</td>
              </tr>
              <tr>
                <td style={styles.tdLabel}>Servicekosten</td>
                <td style={styles.tdValue}>{fmt(fee)}</td>
              </tr>
              <tr>
                <td style={{ ...styles.tdLabel, fontWeight: 700 }}>Totaal</td>
                <td style={{ ...styles.tdValue, fontWeight: 700 }}>{fmt(total)}</td>
              </tr>
            </tbody>
          </table>

          <Hr style={styles.hrLarge} />

          <Text style={styles.footerText}>
            <Link href="https://trouly.nl" style={styles.footerLink}>www.trouly.nl</Link>
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

const styles: Record<string, React.CSSProperties> = {
  body: {
    backgroundColor: "#f8f7f5",
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif",
    color: "#111",
    margin: 0,
    padding: 0,
  },
  header: {
    backgroundColor: "#5E3C44",
    padding: "20px 0",
    textAlign: "center" as const,
  },
  card: {
    backgroundColor: "#ffffff",
    padding: 32,
    borderRadius: 12,
    marginTop: 32,
    marginBottom: 48,
  },
  headline: {
    fontSize: 20,
    fontWeight: 700,
    margin: 0,
    marginBottom: 12,
  },
  subhead: {
    fontSize: 16,
    fontWeight: 700,
    marginTop: 0,
    marginBottom: 4,
  },
  paragraph: {
    fontSize: 14,
    lineHeight: "22px",
    margin: 0,
    marginTop: 6,
  },
  quote: {
    fontSize: 14,
    lineHeight: "22px",
    fontStyle: "italic",
    color: "#333",
  },
  hr: { margin: "24px 0", border: 0, borderTop: "1px solid #eee" },
  hrLarge: { margin: "32px 0", border: 0, borderTop: "1px solid #eee" },
  table: { width: "100%", fontSize: 14, marginTop: 8, borderCollapse: "separate" as const, borderSpacing: 0 },
  tdLabel: { padding: "8px 0", color: "#555", width: "45%" },
  tdValue: { padding: "8px 0", textAlign: "right" as const, color: "#111" },
  footerText: { textAlign: "center" as const, color: "#888", marginTop: 24, fontSize: 12 },
  footerLink: { color: "#8b5c35", textDecoration: "none" },
};
