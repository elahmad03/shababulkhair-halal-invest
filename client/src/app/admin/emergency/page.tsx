import Link from "next/link";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function AdminEmergencyRequestsPage() {
  return (
    <div className="mx-auto max-w-screen-md p-4 md:p-6">
      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <AlertTriangle className="h-5 w-5 text-primary" />
            Emergency Disbursement Requests
          </CardTitle>
          <CardDescription>
            Emergency disbursement management is not yet enabled. Standard member withdrawal requests can be reviewed in Manage Withdrawals.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button asChild className="rounded-lg">
            <Link href="/admin/withdrawals">Open Manage Withdrawals</Link>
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
