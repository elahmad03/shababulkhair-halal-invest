import Link from "next/link";

export default function Footer() {
  return (
    <footer className="border-t border-border bg-card py-6 text-sm text-muted-foreground">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6 lg:px-8">
        <p>&copy; {new Date().getFullYear()} Shababul Khair Halal Investment Ltd. All rights reserved.</p>
        <nav aria-label="Footer" className="flex items-center gap-5">
          <Link href="/about" className="transition-colors hover:text-foreground">
            About
          </Link>
          <Link href="/contact" className="transition-colors hover:text-foreground">
            Contact
          </Link>
          <Link href="/terms" className="transition-colors hover:text-foreground">
            Terms
          </Link>
        </nav>
      </div>
    </footer>
  );
}
