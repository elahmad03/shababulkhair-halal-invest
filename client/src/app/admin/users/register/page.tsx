"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import HeaderBox from "@/components/common/HeaderBox";
import { RegisterUserForm } from "@/components/admin/users/RegisterUserForm";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function AdminRegisterUserPage() {
  const router = useRouter();

  return (
    <div className="mx-auto flex max-w-screen-sm flex-1 flex-col gap-4 p-4 pt-6 md:gap-6 md:p-8">
      <div className="flex flex-col gap-3">
        <Button asChild variant="ghost" size="sm" className="w-fit rounded-lg px-2 text-muted-foreground hover:text-foreground">
          <Link href="/admin/users">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back to Investors
          </Link>
        </Button>

        <HeaderBox
          title="Register User"
          subtext="Create a new member or committee account. Public self-registration is disabled."
        />
      </div>

      <Card className="rounded-xl border-border bg-card">
        <CardHeader>
          <CardTitle className="text-lg">Account Details</CardTitle>
          <CardDescription>
            Provide the user&apos;s personal details and initial login password.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RegisterUserForm
            cancelLabel="Back to Investors"
            doneLabel="View All Investors"
            onCancel={() => router.push("/admin/users")}
            onDone={() => router.push("/admin/users")}
          />
        </CardContent>
      </Card>
    </div>
  );
}
