import type { Metadata } from "next";
import { ContactContent } from "@/components/landing/ContactContent";

export const metadata: Metadata = {
  title: "Contact Us | Shababul Khair Halal Investment Ltd",
  description:
    "Contact Shababul Khair Halal Investment Ltd via phone, WhatsApp, or email for member onboarding, deposits, and investment cycle support.",
};

export default function ContactPage() {
  return <ContactContent />;
}
