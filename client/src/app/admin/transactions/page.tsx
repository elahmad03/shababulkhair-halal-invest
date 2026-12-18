import Link from "next/link";
import { ArrowLeft, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function AdminTransactionsPage() {
  return (
    <div className="mx-auto max-w-screen-md p-4 md:p-6">
      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <BookOpen className="h-5 w-5 text-primary" />
            Platform Transactions View
          </CardTitle>
          <CardDescription>
            Global transaction filtering is not enabled on this route yet. Use the Organizational Ledger or a member&apos;s profile to inspect financial records.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button asChild className="rounded-lg">
            <Link href="/admin/ledger">Open Organizational Ledger</Link>
          </Button>
          <Button asChild variant="outline" className="rounded-lg">
            <Link href="/admin/dashboard">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Dashboard
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
