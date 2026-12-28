import {
  Html,
  Head,
  Preview,
  Body,
  Container,
  Section,
  Heading,
  Text,
  Hr,
  Link,
  Row,
  Column,
} from "@react-email/components";

interface DepositStatusEmailProps {
  memberFirstName: string;
  status: "APPROVED" | "REJECTED";
  amountNaira: number;
  transactionRef?: string | null;
  bankName: string;
  accountNumber: string;
  rejectionReason?: string | null;
  walletUrl: string;
}

export const DepositStatusEmail = ({
  memberFirstName,
  status,
  amountNaira,
  transactionRef,
  bankName,
  accountNumber,
  rejectionReason,
  walletUrl,
}: DepositStatusEmailProps) => {
  const year = new Date().getFullYear();
  const isApproved = status === "APPROVED";
  const formattedAmount = `₦${amountNaira.toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  return (
    <Html>
      <Head />
      <Preview>
        {isApproved
          ? `Deposit of ${formattedAmount} approved and credited`
          : `Deposit of ${formattedAmount} was rejected`}
      </Preview>
      <Body style={main}>
        <Container style={container}>
          <Section style={headerBand}>
            <Heading style={heading}>Shababulkhair</Heading>
            <Text style={tagline}>Empowering communities through halal finance</Text>
          </Section>

          <Section style={section}>
            <Text style={isApproved ? approvedBadge : rejectedBadge}>
              {isApproved ? "Deposit Approved" : "Deposit Rejected"}
            </Text>

            <Text style={text}>
              Assalamu Alaikum {memberFirstName},
            </Text>

            {isApproved ? (
              <Text style={text}>
                Your bank transfer deposit of <strong>{formattedAmount}</strong> has
                been verified by our team and credited to your wallet balance.
              </Text>
            ) : (
              <Text style={text}>
                We could not verify your bank transfer deposit of{" "}
                <strong>{formattedAmount}</strong>. Your wallet has not been
                credited. Please review the reason below and submit a fresh proof
                of payment if needed.
              </Text>
            )}

            <Section style={table}>
              {transactionRef && (
                <Row style={tableRow}>
                  <Column style={tableLabel}>Reference</Column>
                  <Column style={tableValue}>{transactionRef}</Column>
                </Row>
              )}
              <Row style={tableRow}>
                <Column style={tableLabel}>Amount</Column>
                <Column style={tableValue}>{formattedAmount}</Column>
              </Row>
              <Row style={tableRow}>
                <Column style={tableLabel}>Destination Bank</Column>
                <Column style={tableValue}>{bankName}</Column>
              </Row>
              <Row style={tableRow}>
                <Column style={tableLabel}>Account Number</Column>
                <Column style={tableValue}>{accountNumber}</Column>
              </Row>
              <Row style={tableRow}>
                <Column style={tableLabel}>Status</Column>
                <Column
                  style={{
                    ...tableValue,
                    color: isApproved ? "#059669" : "#dc2626",
                  }}
                >
                  {isApproved ? "Approved & Credited" : "Rejected"}
                </Column>
              </Row>
            </Section>

            {!isApproved && rejectionReason && (
              <Section style={reasonBox}>
                <Text style={reasonLabel}>Rejection Reason</Text>
                <Text style={reasonText}>{rejectionReason}</Text>
              </Section>
            )}

            <Section style={ctaContainer}>
              <Link href={walletUrl} style={ctaButton}>
                Open My Wallet →
              </Link>
            </Section>
          </Section>

          <Hr style={hr} />
          <Text style={footer}>Shababulkhair Halal Investment Ltd</Text>
          <Text style={footer}>
            &copy; {year} Shababulkhair. All rights reserved.
          </Text>
        </Container>
      </Body>
    </Html>
  );
};

export default DepositStatusEmail;

const main = {
  backgroundColor: "#f4f6f8",
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  padding: "24px 0",
};

const container = {
  backgroundColor: "#ffffff",
  borderRadius: "8px",
  maxWidth: "560px",
  margin: "0 auto",
  overflow: "hidden" as const,
  border: "1px solid #e5e7eb",
};

const headerBand = {
  backgroundColor: "#064e3b",
  padding: "24px 28px",
  textAlign: "center" as const,
};

const heading = {
  color: "#ffffff",
  fontSize: "22px",
  fontWeight: "700",
  margin: "0",
};

const tagline = {
  color: "#a7f3d0",
  fontSize: "12px",
  margin: "6px 0 0 0",
};

const section = {
  padding: "28px",
};

const approvedBadge = {
  display: "inline-block",
  backgroundColor: "#d1fae5",
  color: "#065f46",
  fontSize: "12px",
  fontWeight: "700",
  padding: "4px 10px",
  borderRadius: "4px",
  margin: "0 0 16px 0",
};

const rejectedBadge = {
  display: "inline-block",
  backgroundColor: "#fee2e2",
  color: "#991b1b",
  fontSize: "12px",
  fontWeight: "700",
  padding: "4px 10px",
  borderRadius: "4px",
  margin: "0 0 16px 0",
};

const text = {
  color: "#1f2937",
  fontSize: "14px",
  lineHeight: "22px",
  margin: "0 0 14px 0",
};

const table = {
  backgroundColor: "#f9fafb",
  borderRadius: "6px",
  padding: "12px 16px",
  margin: "16px 0",
  border: "1px solid #e5e7eb",
};

const tableRow = {
  padding: "6px 0",
};

const tableLabel = {
  color: "#6b7280",
  fontSize: "13px",
  width: "45%",
};

const tableValue = {
  color: "#111827",
  fontSize: "13px",
  fontWeight: "600",
};

const reasonBox = {
  backgroundColor: "#fef2f2",
  border: "1px solid #fecaca",
  borderRadius: "6px",
  padding: "12px 16px",
  margin: "16px 0",
};

const reasonLabel = {
  color: "#991b1b",
  fontSize: "12px",
  fontWeight: "700",
  margin: "0 0 4px 0",
  textTransform: "uppercase" as const,
};

const reasonText = {
  color: "#7f1d1d",
  fontSize: "13px",
  lineHeight: "20px",
  margin: "0",
};

const ctaContainer = {
  textAlign: "center" as const,
  margin: "24px 0 8px 0",
};

const ctaButton = {
  backgroundColor: "#059669",
  color: "#ffffff",
  fontSize: "14px",
  fontWeight: "600",
  padding: "12px 24px",
  borderRadius: "6px",
  textDecoration: "none",
  display: "inline-block",
};

const hr = {
  borderColor: "#e5e7eb",
  margin: "0",
};

const footer = {
  color: "#9ca3af",
  fontSize: "12px",
  textAlign: "center" as const,
  margin: "8px 0",
};
