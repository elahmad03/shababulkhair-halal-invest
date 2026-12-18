import Link from "next/link";
import { ArrowRight, BookOpen, ShieldCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function AboutPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-screen-lg space-y-8 px-4 py-12 md:px-6">
        <section className="space-y-4">
          <p className="font-mono text-xs uppercase tracking-widest text-primary">
            About Shababul Khair
          </p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Shariah-Compliant Cooperative Investment
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
            Shababul Khair Halal Investment Ltd is a digital investment cooperative. Members pool
            capital into structured investment cycles, funds are deployed into vetted real-economy
            business ventures, and realized profits are distributed transparently in proportion to
            each member&apos;s shareholding.
          </p>
        </section>

        <section className="grid gap-4 md:grid-cols-3 md:gap-6">
          <Card className="rounded-xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-5 w-5 text-primary" />
                Verified &amp; Auditable
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Every member completes identity verification, and every deposit, share purchase,
              profit distribution, and disbursement is recorded in an auditable ledger.
            </CardContent>
          </Card>

          <Card className="rounded-xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="h-5 w-5 text-primary" />
                Cooperative Profit Split
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              At cycle close, realized venture returns are split between investors and the
              organization with proportional, integer-kobo precision.
            </CardContent>
          </Card>

          <Card className="rounded-xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BookOpen className="h-5 w-5 text-primary" />
                Full Lifecycle Control
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Members can track active cycles, inspect allocated ventures, download investment
              receipts, withdraw funds, or enable automatic cycle reinvestment.
            </CardContent>
          </Card>
        </section>

        <div className="flex flex-wrap gap-3">
          <Button asChild className="rounded-lg">
            <Link href="/sign-up">
              Create an Account
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
          <Button asChild variant="outline" className="rounded-lg">
            <Link href="/terms">Read Terms &amp; Conditions</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
