"use client";

import { useId, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface SupportLine {
  id: string;
  code: string;
  label: string;
  description: string;
  localDisplay: string;
  rawLocal: string;
  e164: string;
  intlDisplay: string;
  whatsappNumber: string;
}

const SUPPORT_EMAIL = "shababhalalinvestltd@gmail.com";

const SUPPORT_LINES: SupportLine[] = [
  {
    id: "line-1",
    code: "LINE 01",
    label: "Member Support & Registration",
    description: "Account onboarding, new member registration, and sign-in help.",
    localDisplay: "0813 880 4305",
    rawLocal: "08138804305",
    e164: "+2348138804305",
    intlDisplay: "+234 813 880 4305",
    whatsappNumber: "2348138804305",
  },
  {
    id: "line-2",
    code: "LINE 02",
    label: "Deposits & Wallet Desk",
    description: "Lotus Bank transfer proofs, wallet funding, and receipt checks.",
    localDisplay: "0704 388 8528",
    rawLocal: "07043888528",
    e164: "+2347043888528",
    intlDisplay: "+234 704 388 8528",
    whatsappNumber: "2347043888528",
  },
  {
    id: "line-3",
    code: "LINE 03",
    label: "Cycles & Disbursements",
    description: "Investment cycle updates, profit splits, and payout inquiries.",
    localDisplay: "0816 433 6141",
    rawLocal: "08164336141",
    e164: "+2348164336141",
    intlDisplay: "+234 816 433 6141",
    whatsappNumber: "2348164336141",
  },
];

const INQUIRY_TOPICS = [
  "Account Registration",
  "KYC Verification",
  "Wallet & Deposit Proof",
  "Investment Cycles",
  "Withdrawals & Disbursements",
  "General Inquiry",
] as const;

export function ContactContent() {
  const idPrefix = useId();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [senderName, setSenderName] = useState("");
  const [topic, setTopic] = useState<string>(INQUIRY_TOPICS[0]);
  const [message, setMessage] = useState("");
  const [selectedLineId, setSelectedLineId] = useState<string>(SUPPORT_LINES[0].id);

  const handleCopy = async (value: string, key: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(key);
      toast.success(`${label} copied`);
      setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  const buildMessageText = () => {
    const trimmedName = senderName.trim();
    const trimmedMsg = message.trim();
    const lines = [
      `Assalamu Alaikum Shababul Khair Support,`,
      `Topic: ${topic}`,
      trimmedName ? `Name: ${trimmedName}` : null,
      "",
      trimmedMsg || "I would like to make an inquiry.",
    ].filter((part): part is string => part !== null);
    return lines.join("\n");
  };

  const selectedLine =
    SUPPORT_LINES.find((l) => l.id === selectedLineId) ?? SUPPORT_LINES[0];

  const handleOpenEmail = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const subject = encodeURIComponent(`[${topic}] Inquiry — Shababul Khair`);
    const body = encodeURIComponent(buildMessageText());
    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
  };

  const whatsappComposeHref = `https://wa.me/${selectedLine.whatsappNumber}?text=${encodeURIComponent(
    buildMessageText()
  )}`;

  return (
    <div className="mx-auto max-w-screen-lg space-y-10 px-4 py-10 md:px-6 md:py-14">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-xl border border-border bg-card p-6 md:p-10">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl space-y-3">
            <Badge
              variant="outline"
              className="w-fit rounded-lg border-primary/30 bg-primary/10 px-2.5 py-1 font-mono text-xs uppercase tracking-widest text-primary"
            >
              Contact &amp; Member Support
            </Badge>
            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Speak directly with Shababul Khair
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Reach our cooperative support team by direct phone call, WhatsApp, or email for
              account registration, KYC verification, wallet deposits, and investment cycle
              assistance.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <Button asChild className="min-h-11 rounded-lg font-medium">
              <a href={`mailto:${SUPPORT_EMAIL}`}>
                <Mail className="mr-2 h-4 w-4" />
                Email Support
              </a>
            </Button>
            <Button asChild variant="outline" className="min-h-11 rounded-lg font-medium">
              <a
                href={`https://wa.me/${SUPPORT_LINES[0].whatsappNumber}?text=${encodeURIComponent(
                  "Assalamu Alaikum Shababul Khair Support, I need assistance."
                )}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle className="mr-2 h-4 w-4 text-primary" />
                WhatsApp Chat
                <ExternalLink className="ml-1.5 h-3.5 w-3.5 text-muted-foreground" />
              </a>
            </Button>
          </div>
        </div>
      </section>

      {/* Phone & WhatsApp Support Lines */}
      <section aria-labelledby={`${idPrefix}-lines-heading`} className="space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id={`${idPrefix}-lines-heading`}
              className="text-xl font-semibold tracking-tight text-foreground"
            >
              Phone &amp; WhatsApp Lines
            </h2>
            <p className="text-sm text-muted-foreground">
              Tap Call to dial directly or open a WhatsApp conversation on any line.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-6">
          {SUPPORT_LINES.map((line) => {
            const isCopied = copiedId === line.id;
            return (
              <article
                key={line.id}
                className="flex flex-col justify-between gap-5 rounded-xl border border-border bg-card p-6 transition-colors hover:border-primary/40"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge
                      variant="secondary"
                      className="rounded-md font-mono text-[11px] tracking-wider"
                    >
                      {line.code}
                    </Badge>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(line.rawLocal, line.id, `${line.localDisplay}`)
                      }
                      aria-label={`Copy phone number ${line.localDisplay}`}
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-primary" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div>
                    <h3 className="text-base font-semibold text-foreground">{line.label}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {line.description}
                    </p>
                  </div>

                  <div className="rounded-lg border border-border bg-background px-3.5 py-3">
                    <p className="font-mono text-xl font-semibold tracking-tight tabular-nums text-foreground">
                      {line.localDisplay}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-muted-foreground tabular-nums">
                      {line.intlDisplay}
                    </p>
                  </div>
                </div>

                <footer className="grid grid-cols-2 gap-2.5">
                  <Button asChild className="min-h-11 w-full rounded-lg">
                    <a
                      href={`tel:${line.e164}`}
                      aria-label={`Call ${line.label} on ${line.localDisplay}`}
                    >
                      <Phone className="mr-1.5 h-4 w-4" />
                      Call
                    </a>
                  </Button>
                  <Button asChild variant="outline" className="min-h-11 w-full rounded-lg">
                    <a
                      href={`https://wa.me/${line.whatsappNumber}?text=${encodeURIComponent(
                        `Assalamu Alaikum Shababul Khair (${line.label}), I would like assistance.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Chat on WhatsApp with ${line.label} (${line.localDisplay})`}
                    >
                      <MessageCircle className="mr-1.5 h-4 w-4 text-primary" />
                      WhatsApp
                    </a>
                  </Button>
                </footer>
              </article>
            );
          })}
        </div>
      </section>

      {/* Official Email + Quick Inquiry Builder */}
      <section
        aria-labelledby={`${idPrefix}-email-heading`}
        className="grid grid-cols-1 gap-6 lg:grid-cols-5"
      >
        {/* Official Email & Trust Info */}
        <div className="flex flex-col gap-4 lg:col-span-2">
          <article className="flex flex-1 flex-col justify-between gap-5 rounded-xl border border-border bg-card p-6">
            <div className="space-y-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
                <Mail className="h-5 w-5" />
              </div>

              <div>
                <h2
                  id={`${idPrefix}-email-heading`}
                  className="text-lg font-semibold text-foreground"
                >
                  Official Email
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Send documentation, account registration requests, or formal cooperative
                  inquiries directly to our inbox.
                </p>
              </div>

              <div className="rounded-lg border border-border bg-background p-3.5">
                <p className="break-all font-mono text-sm font-medium text-foreground">
                  {SUPPORT_EMAIL}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Button asChild className="min-h-11 rounded-lg">
                <a href={`mailto:${SUPPORT_EMAIL}`}>
                  <Mail className="mr-1.5 h-4 w-4" />
                  Send Email
                </a>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleCopy(SUPPORT_EMAIL, "email", "Email address")}
                className="min-h-11 rounded-lg"
              >
                {copiedId === "email" ? (
                  <>
                    <Check className="mr-1.5 h-4 w-4 text-primary" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="mr-1.5 h-4 w-4" />
                    Copy Email
                  </>
                )}
              </Button>
            </div>
          </article>

          <article className="rounded-xl border border-border bg-card p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Clock className="h-4 w-4 text-primary" />
              <span>Support Availability</span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Phone &amp; WhatsApp support lines are active Monday to Saturday, 8:00 AM – 6:00 PM
              WAT. Emails are reviewed in order of receipt.
            </p>
            <div className="flex items-start gap-2 rounded-lg border border-border bg-background p-3 text-xs text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>
                Never share your password or email OTP code with anyone. Administrators only verify
                your identity through official channels.
              </span>
            </div>
          </article>
        </div>

        {/* Quick Inquiry Launcher */}
        <article className="rounded-xl border border-border bg-card p-6 lg:col-span-3">
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold text-foreground">Compose Quick Inquiry</h2>
            <p className="text-sm text-muted-foreground">
              Draft your message below and send it immediately via Email or WhatsApp.
            </p>
          </div>

          <form onSubmit={handleOpenEmail} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor={`${idPrefix}-name`}>Your Name</Label>
                <Input
                  id={`${idPrefix}-name`}
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Full name"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  className="min-h-11 rounded-lg bg-background"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor={`${idPrefix}-topic`}>Topic</Label>
                <Select value={topic} onValueChange={setTopic}>
                  <SelectTrigger
                    id={`${idPrefix}-topic`}
                    className="min-h-11 w-full rounded-lg bg-background"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {INQUIRY_TOPICS.map((item) => (
                      <SelectItem key={item} value={item}>
                        {item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-line`}>WhatsApp Line</Label>
              <Select value={selectedLineId} onValueChange={setSelectedLineId}>
                <SelectTrigger
                  id={`${idPrefix}-line`}
                  className="min-h-11 w-full rounded-lg bg-background"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SUPPORT_LINES.map((line) => (
                    <SelectItem key={line.id} value={line.id}>
                      {line.localDisplay} — {line.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-message`}>Message</Label>
              <Textarea
                id={`${idPrefix}-message`}
                name="message"
                rows={4}
                placeholder="Tell us how we can assist you..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="rounded-lg bg-background"
              />
            </div>

            <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
              <Button type="submit" className="min-h-11 flex-1 rounded-lg font-medium">
                <Mail className="mr-2 h-4 w-4" />
                Send via Email
              </Button>
              <Button
                asChild
                variant="outline"
                className="min-h-11 flex-1 rounded-lg font-medium"
              >
                <a href={whatsappComposeHref} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="mr-2 h-4 w-4 text-primary" />
                  Send via WhatsApp
                  <ExternalLink className="ml-1.5 h-3.5 w-3.5 text-muted-foreground" />
                </a>
              </Button>
            </div>
          </form>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
            <span>Already a registered member?</span>
            <Link
              href="/sign-in"
              className="inline-flex items-center font-medium text-primary hover:underline underline-offset-4"
            >
              Sign in to your account
              <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Link>
          </div>
        </article>
      </section>
    </div>
  );
}
