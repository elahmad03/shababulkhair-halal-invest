import Link from "next/link";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function SignUpPage() {
  return (
    <div className="mx-auto w-full max-w-md">
      <Card className="rounded-xl border-border bg-card shadow-sm">
        <CardHeader className="space-y-3 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
            <LockKeyhole className="h-6 w-6" />
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight text-foreground">
            Administrator-Only Registration
          </CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            Public self-registration is disabled. New member and committee accounts are registered
            directly by a Shababul Khair administrator.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3 text-center text-sm text-muted-foreground">
          <p>
            If an administrator has already registered your account, sign in with the email address
            and initial password provided to you.
          </p>
        </CardContent>

        <CardFooter className="flex flex-col gap-3 border-t border-border bg-muted/30 px-6 py-5">
          <Button asChild className="w-full rounded-lg font-semibold">
            <Link href="/sign-in">
              Go to Sign In
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
          <Button asChild variant="outline" className="w-full rounded-lg">
            <Link href="/contact">Contact Support</Link>
          </Button>
          <Button asChild variant="ghost" className="w-full rounded-lg">
            <Link href="/about">About Shababul Khair</Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
