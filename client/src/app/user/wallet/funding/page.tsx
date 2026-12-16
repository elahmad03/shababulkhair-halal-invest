import { redirect } from "next/navigation";

export default function WalletFundingRedirectPage() {
  redirect("/user/wallet?action=deposit");
}
